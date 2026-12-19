using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Data.Sqlite;

namespace CampusOs.EdgeAgent;

public sealed record BiometricPunchEvent(
    string ClientOperationId,
    string EmployeeId,
    string CardUid,
    string PunchAtIso,
    string Direction = "in",
    string SourceConnector = "generic");

public sealed class EdgeQueueStore : IDisposable
{
    private readonly SqliteConnection _conn;
    private readonly byte[] _encKey;

    public EdgeQueueStore(EdgeAgentOptions options)
    {
        var dir = Path.GetDirectoryName(options.QueueDbPath);
        if (!string.IsNullOrWhiteSpace(dir)) Directory.CreateDirectory(dir);

        _encKey = SHA256.HashData(Encoding.UTF8.GetBytes(options.QueueEncryptionPassphrase));
        _conn = new SqliteConnection($"Data Source={options.QueueDbPath};Cache=Shared");
        _conn.Open();
        EnsureSchema();
    }

    private void EnsureSchema()
    {
        using var cmd = _conn.CreateCommand();
        cmd.CommandText = """
            CREATE TABLE IF NOT EXISTS edge_queue (
              client_operation_id TEXT PRIMARY KEY,
              payload_enc BLOB NOT NULL,
              nonce BLOB NOT NULL,
              tag BLOB NOT NULL,
              attempts INTEGER NOT NULL DEFAULT 0,
              status TEXT NOT NULL DEFAULT 'pending',
              last_error TEXT,
              created_at_utc TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_edge_queue_status ON edge_queue(status, created_at_utc);
            """;
        cmd.ExecuteNonQuery();
    }

    public bool Enqueue(BiometricPunchEvent evt)
    {
        var plain = JsonSerializer.SerializeToUtf8Bytes(evt);
        var nonce = RandomNumberGenerator.GetBytes(12);
        var cipher = new byte[plain.Length];
        var tag = new byte[16];
        using (var aes = new AesGcm(_encKey, 16))
        {
            aes.Encrypt(nonce, plain, cipher, tag);
        }

        using var cmd = _conn.CreateCommand();
        cmd.CommandText = """
            INSERT OR IGNORE INTO edge_queue (client_operation_id, payload_enc, nonce, tag, attempts, status, created_at_utc)
            VALUES ($id, $enc, $nonce, $tag, 0, 'pending', $ts)
            """;
        cmd.Parameters.AddWithValue("$id", evt.ClientOperationId);
        cmd.Parameters.AddWithValue("$enc", cipher);
        cmd.Parameters.AddWithValue("$nonce", nonce);
        cmd.Parameters.AddWithValue("$tag", tag);
        cmd.Parameters.AddWithValue("$ts", DateTimeOffset.UtcNow.ToString("O"));
        return cmd.ExecuteNonQuery() > 0;
    }

    public List<BiometricPunchEvent> DequeuePending(int batchSize = 50, int maxAttempts = 8)
    {
        var result = new List<BiometricPunchEvent>();
        using var cmd = _conn.CreateCommand();
        cmd.CommandText = """
            SELECT payload_enc, nonce, tag
            FROM edge_queue
            WHERE status = 'pending' AND attempts < $max
            ORDER BY created_at_utc ASC
            LIMIT $lim
            """;
        cmd.Parameters.AddWithValue("$max", maxAttempts);
        cmd.Parameters.AddWithValue("$lim", batchSize);

        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            var cipher = (byte[])reader[0];
            var nonce = (byte[])reader[1];
            var tag = (byte[])reader[2];
            var plain = new byte[cipher.Length];
            using var aes = new AesGcm(_encKey, 16);
            aes.Decrypt(nonce, cipher, tag, plain);
            var evt = JsonSerializer.Deserialize<BiometricPunchEvent>(plain);
            if (evt is not null) result.Add(evt);
        }
        return result;
    }

    public void MarkSynced(IEnumerable<string> ids)
    {
        using var tx = _conn.BeginTransaction();
        foreach (var id in ids)
        {
            using var cmd = _conn.CreateCommand();
            cmd.Transaction = tx;
            cmd.CommandText = "UPDATE edge_queue SET status = 'synced', last_error = NULL WHERE client_operation_id = $id";
            cmd.Parameters.AddWithValue("$id", id);
            cmd.ExecuteNonQuery();
        }
        tx.Commit();
    }

    public void RecordFailure(IEnumerable<string> ids, string error, int maxAttempts = 8)
    {
        using var tx = _conn.BeginTransaction();
        foreach (var id in ids)
        {
            using var cmd = _conn.CreateCommand();
            cmd.Transaction = tx;
            cmd.CommandText = """
                UPDATE edge_queue
                SET attempts = attempts + 1,
                    last_error = $err,
                    status = CASE WHEN attempts + 1 >= $max THEN 'dead_letter' ELSE 'pending' END
                WHERE client_operation_id = $id
                """;
            cmd.Parameters.AddWithValue("$id", id);
            cmd.Parameters.AddWithValue("$err", error);
            cmd.Parameters.AddWithValue("$max", maxAttempts);
            cmd.ExecuteNonQuery();
        }
        tx.Commit();
    }

    public void Dispose() => _conn.Dispose();
}
