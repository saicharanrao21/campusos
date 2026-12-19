using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace CampusOs.EdgeAgent;

public sealed class EdgeAgentOptions
{
    public string ApiBaseUrl { get; init; } = "http://localhost:4000/api/v1";
    public string DeviceCode { get; init; } = "";
    public string DeviceToken { get; init; } = "";
    public string HmacSecret { get; init; } = "";
    public string QueueDbPath { get; init; } = Path.Combine(AppContext.BaseDirectory, "data", "edge_queue.db");
    public string QueueEncryptionPassphrase { get; init; } = "";
    public int PollIntervalSeconds { get; init; } = 15;
    public string ZKTecoHost { get; init; } = "";
    public string EsslEndpoint { get; init; } = "";
    public string TallyLanUrl { get; init; } = "";

    public static EdgeAgentOptions FromConfiguration(IConfiguration cfg)
    {
        var section = cfg.GetSection("CampusOsEdge");
        var passphrase = Environment.GetEnvironmentVariable("EDGE_QUEUE_KEY")
            ?? section["QueueEncryptionPassphrase"]
            ?? "";
        if (string.IsNullOrWhiteSpace(passphrase))
        {
            throw new InvalidOperationException("EDGE_QUEUE_KEY environment variable must be set for AES-256-GCM offline queue encryption.");
        }
        return new EdgeAgentOptions
        {
            ApiBaseUrl = Environment.GetEnvironmentVariable("CAMPUSOS_API_BASE") ?? section["ApiBaseUrl"] ?? "http://localhost:4000/api/v1",
            DeviceCode = Environment.GetEnvironmentVariable("DEVICE_CODE") ?? section["DeviceCode"] ?? "",
            DeviceToken = Environment.GetEnvironmentVariable("DEVICE_TOKEN") ?? section["DeviceToken"] ?? "",
            HmacSecret = Environment.GetEnvironmentVariable("HMAC_SECRET") ?? section["HmacSecret"] ?? "",
            QueueDbPath = Environment.GetEnvironmentVariable("EDGE_QUEUE_DB") ?? section["QueueDbPath"] ?? Path.Combine(AppContext.BaseDirectory, "data", "edge_queue.db"),
            QueueEncryptionPassphrase = passphrase,
            PollIntervalSeconds = Math.Max(5, int.TryParse(section["PollIntervalSeconds"], out var sec) ? sec : 15),
            ZKTecoHost = Environment.GetEnvironmentVariable("EDGE_ZKTECO_HOST") ?? "",
            EsslEndpoint = Environment.GetEnvironmentVariable("EDGE_ESSL_ENDPOINT") ?? "",
            TallyLanUrl = Environment.GetEnvironmentVariable("EDGE_TALLY_LAN_URL") ?? "",
        };
    }
}

public sealed class CampusOsEdgeDispatcher(HttpClient httpClient, EdgeAgentOptions options)
{
    public static string SignBatchPayload(string deviceCode, long sentAtEpochSeconds, int count, string hmacSecret)
    {
        var canonical = $"{deviceCode}:{sentAtEpochSeconds}:{count}";
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(hmacSecret));
        return Convert.ToHexStringLower(hmac.ComputeHash(Encoding.UTF8.GetBytes(canonical)));
    }

    public async Task<HttpResponseMessage> ReplayBatchAsync(IReadOnlyList<BiometricPunchEvent> events, CancellationToken ct)
    {
        var sentAt = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var sig = SignBatchPayload(options.DeviceCode, sentAt, events.Count, options.HmacSecret);
        var payload = JsonSerializer.Serialize(new
        {
            deviceCode = options.DeviceCode,
            sentAtEpochSeconds = sentAt,
            events
        }, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });

        using var req = new HttpRequestMessage(HttpMethod.Post, $"{options.ApiBaseUrl.TrimEnd('/')}/integrations/edge-agent/punches")
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json")
        };
        req.Headers.Add("x-device-token", options.DeviceToken);
        req.Headers.Add("x-device-signature", sig);
        return await httpClient.SendAsync(req, ct);
    }
}

public sealed class EdgeSyncWorker(
    ILogger<EdgeSyncWorker> logger,
    EdgeAgentOptions options,
    EdgeQueueStore queue,
    IEnumerable<IBiometricConnector> connectors,
    TallyPrimeLanBridge tallyBridge,
    CampusOsEdgeDispatcher dispatcher) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("CampusOS Edge Agent started. Poll interval: {Interval}s", options.PollIntervalSeconds);
        foreach (var c in connectors)
        {
            var h = c.GetHealth();
            logger.LogInformation("Connector {Name} ({Protocol}): {Note}", h.Name, h.Protocol, h.StatusNote);
        }
        var th = tallyBridge.GetHealth();
        logger.LogInformation("Connector {Name} ({Protocol}): {Note}", th.Name, th.Protocol, th.StatusNote);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                foreach (var connector in connectors)
                {
                    var punches = await connector.PollNewPunchesAsync(stoppingToken);
                    foreach (var p in punches) queue.Enqueue(p);
                }

                if (!string.IsNullOrWhiteSpace(options.DeviceCode) && !string.IsNullOrWhiteSpace(options.HmacSecret))
                {
                    var pending = queue.DequeuePending(50);
                    if (pending.Count > 0)
                    {
                        var resp = await dispatcher.ReplayBatchAsync(pending, stoppingToken);
                        if (resp.IsSuccessStatusCode)
                        {
                            queue.MarkSynced(pending.Select(p => p.ClientOperationId));
                            logger.LogInformation("Synced {Count} offline punches to CampusOS API.", pending.Count);
                        }
                        else
                        {
                            queue.RecordFailure(pending.Select(p => p.ClientOperationId), $"HTTP {(int)resp.StatusCode}");
                        }
                    }
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Edge sync cycle failed; queued records preserved for retry.");
            }

            await Task.Delay(TimeSpan.FromSeconds(options.PollIntervalSeconds), stoppingToken);
        }
    }
}
