# Logs CPU/GPU throttling indicators (read-only sampling; stop with Ctrl+C).
# Usage: powershell -File packages\benchmark\tools\hw-monitor.ps1 -Out benchmark-runs\<experiment>\hw-log.csv [-IntervalSec 30]
# cpuPerfPct: % of nominal frequency (sustained values well below ~100 under load suggest throttling).
# gpuThrottleMask/gpuHwThermal/gpuSwThermal come from nvidia-smi (NVIDIA GPUs only).
param([Parameter(Mandatory = $true)][string]$Out, [int]$IntervalSec = 30)
if (-not (Test-Path $Out)) { "time,gpuTempC,gpuSmMHz,gpuPowerW,gpuThrottleMask,gpuHwThermal,gpuSwThermal,cpuPerfPct,cpuUtilPct" | Out-File $Out -Encoding ascii }
while ($true) {
  $g = (nvidia-smi --query-gpu=temperature.gpu,clocks.sm,power.draw,clocks_throttle_reasons.active,clocks_throttle_reasons.hw_thermal_slowdown,clocks_throttle_reasons.sw_thermal_slowdown --format=csv,noheader,nounits 2>$null) -replace '\s',''
  $c = Get-Counter '\Processor Information(_Total)\% Processor Performance','\Processor Information(_Total)\% Processor Utility' -ErrorAction SilentlyContinue
  $perf = [math]::Round(($c.CounterSamples | ? Path -like '*performance').CookedValue)
  $util = [math]::Round(($c.CounterSamples | ? Path -like '*utility').CookedValue)
  "$((Get-Date).ToString('s')),$g,$perf,$util" | Out-File $Out -Append -Encoding ascii
  Start-Sleep -Seconds $IntervalSec
}
