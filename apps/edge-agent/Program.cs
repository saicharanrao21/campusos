using CampusOs.EdgeAgent;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

var builder = Host.CreateApplicationBuilder(args);

builder.Services.AddWindowsService(options =>
{
    options.ServiceName = "CampusOS Edge Agent";
});

builder.Services.AddSingleton(sp =>
{
    var cfg = sp.GetRequiredService<IConfiguration>();
    return EdgeAgentOptions.FromConfiguration(cfg);
});

builder.Services.AddSingleton<EdgeQueueStore>();
builder.Services.AddSingleton<IBiometricConnector, ZKTecoConnector>();
builder.Services.AddSingleton<IBiometricConnector, EsslConnector>();
builder.Services.AddSingleton<TallyPrimeLanBridge>();
builder.Services.AddHttpClient<CampusOsEdgeDispatcher>();
builder.Services.AddHostedService<EdgeSyncWorker>();

var host = builder.Build();
await host.RunAsync();
