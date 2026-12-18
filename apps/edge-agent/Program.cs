using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace CampusOs.EdgeAgent;

public sealed record BiometricPunchEvent(
    string ClientOperationId,
    string EmployeeId,
    string CardUid,
    string PunchAtIso,
    string Direction = "in");

public sealed class CampusOsEdgeDispatcher(HttpClient httpClient, string apiBaseUrl, string deviceCode, string deviceToken, string hmacSecret)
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
        var sig = SignBatchPayload(deviceCode, sentAt, events.Count, hmacSecret);
        var payload = JsonSerializer.Serialize(new
        {
            deviceCode,
            sentAtEpochSeconds = sentAt,
            events
        }, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });

        using var req = new HttpRequestMessage(HttpMethod.Post, $"{apiBaseUrl.TrimEnd('/')}/integrations/edge-agent/punches")
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json")
        };
        req.Headers.Add("x-device-token", deviceToken);
        req.Headers.Add("x-device-signature", sig);
        return await httpClient.SendAsync(req, ct);
    }
}

public static class Program
{
    public static void Main(string[] args)
    {
        // Configure CAMPUSOS_API_BASE, DEVICE_CODE, DEVICE_TOKEN, HMAC_SECRET via host environment before systemd / Windows Service launch.
        Console.WriteLine("CampusOS .NET 10 Biometric & Tally Edge Agent ready.");
    }
}
