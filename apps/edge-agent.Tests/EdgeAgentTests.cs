using CampusOs.EdgeAgent;
using Xunit;

namespace CampusOs.EdgeAgent.Tests;

public sealed class EdgeAgentTests
{
    [Fact]
    public void SignBatchPayload_IsDeterministicHmacSha256Hex()
    {
        var sig1 = CampusOsEdgeDispatcher.SignBatchPayload("DEV-01", 1734567890, 2, "secret-key-12345");
        var sig2 = CampusOsEdgeDispatcher.SignBatchPayload("DEV-01", 1734567890, 2, "secret-key-12345");
        var sig3 = CampusOsEdgeDispatcher.SignBatchPayload("DEV-01", 1734567891, 2, "secret-key-12345");

        Assert.Equal(64, sig1.Length);
        Assert.Equal(sig1, sig2);
        Assert.NotEqual(sig1, sig3);
    }

    [Fact]
    public void EdgeQueueStore_EncryptsPersistsDedupesAndDeadLetters()
    {
        var tempDb = Path.Combine(Path.GetTempPath(), $"campusos_edge_test_{Guid.NewGuid():N}.db");
        try
        {
            var opts = new EdgeAgentOptions
            {
                QueueDbPath = tempDb,
                QueueEncryptionPassphrase = "unit-test-aes-gcm-passphrase-2026"
            };

            using (var store = new EdgeQueueStore(opts))
            {
                var ev = new BiometricPunchEvent("op-1", "emp-1", "CARD-99", "2026-12-19T08:00:00Z", "in", "zkteco");
                Assert.True(store.Enqueue(ev));
                Assert.False(store.Enqueue(ev)); // idempotent dedupe

                var bytes = File.ReadAllBytes(tempDb);
                var raw = System.Text.Encoding.UTF8.GetString(bytes);
                Assert.DoesNotContain("CARD-99", raw); // AES-256-GCM encrypted at rest
            }

            using (var reopened = new EdgeQueueStore(opts))
            {
                var pending = reopened.DequeuePending(10, maxAttempts: 2);
                Assert.Single(pending);
                reopened.RecordFailure(["op-1"], "HTTP 503", maxAttempts: 2);
                reopened.RecordFailure(["op-1"], "HTTP 503", maxAttempts: 2);
                Assert.Empty(reopened.DequeuePending(10, maxAttempts: 2)); // dead-lettered
            }
        }
        finally
        {
            if (File.Exists(tempDb)) File.Delete(tempDb);
        }
    }
}
