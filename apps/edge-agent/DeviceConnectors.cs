namespace CampusOs.EdgeAgent;

public sealed record ConnectorHealth(string Name, string Protocol, bool Configured, string StatusNote);

public interface IBiometricConnector
{
    string Name { get; }
    ConnectorHealth GetHealth();
    Task<IReadOnlyList<BiometricPunchEvent>> PollNewPunchesAsync(CancellationToken ct);
}

/// <summary>
/// ZKTeco connector contract. Validate exact terminal model & firmware (TCP/ADMS/SDK)
/// in a physical hardware lab before marking production-compatible.
/// </summary>
public sealed class ZKTecoConnector(EdgeAgentOptions options) : IBiometricConnector
{
    public string Name => "ZKTeco";

    public ConnectorHealth GetHealth() => new(
        Name,
        "TCP / ADMS Push (model-dependent)",
        !string.IsNullOrWhiteSpace(options.ZKTecoHost),
        string.IsNullOrWhiteSpace(options.ZKTecoHost)
            ? "Config Required: set EDGE_ZKTECO_HOST after lab model verification"
            : "Adapter ready; verify exact firmware handshake on site");

    public Task<IReadOnlyList<BiometricPunchEvent>> PollNewPunchesAsync(CancellationToken ct)
    {
        // Hardware SDK binding intentionally deferred pending exact customer model/firmware lab verification.
        return Task.FromResult<IReadOnlyList<BiometricPunchEvent>>([]);
    }
}

/// <summary>
/// eSSL connector contract. Validate exact terminal model & firmware before production activation.
/// </summary>
public sealed class EsslConnector(EdgeAgentOptions options) : IBiometricConnector
{
    public string Name => "eSSL";

    public ConnectorHealth GetHealth() => new(
        Name,
        "SOAP / Local Push (model-dependent)",
        !string.IsNullOrWhiteSpace(options.EsslEndpoint),
        string.IsNullOrWhiteSpace(options.EsslEndpoint)
            ? "Config Required: set EDGE_ESSL_ENDPOINT after lab model verification"
            : "Adapter ready; verify exact firmware handshake on site");

    public Task<IReadOnlyList<BiometricPunchEvent>> PollNewPunchesAsync(CancellationToken ct)
    {
        return Task.FromResult<IReadOnlyList<BiometricPunchEvent>>([]);
    }
}

/// <summary>
/// TallyPrime LAN HTTP XML bridge contract (localhost:9000 typical TallyPrime XML Server).
/// </summary>
public sealed class TallyPrimeLanBridge(EdgeAgentOptions options)
{
    public ConnectorHealth GetHealth() => new(
        "TallyPrime",
        "HTTP XML Bridge",
        !string.IsNullOrWhiteSpace(options.TallyLanUrl),
        string.IsNullOrWhiteSpace(options.TallyLanUrl)
            ? "Config Required: set EDGE_TALLY_LAN_URL pointing to authorized TallyPrime XML Server"
            : "Bridge configured; validate ledger name mapping with school CA");
}
