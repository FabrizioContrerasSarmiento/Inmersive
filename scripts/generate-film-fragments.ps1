[CmdletBinding()]
param(
  [string]$InputPath = "",
  [string]$OutputDirectory = "",
  [switch]$Force,
  [switch]$SubtitlesOnly,
  [switch]$ValidateOnly
)

$ErrorActionPreference = "Stop"
$scriptDirectory = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $InputPath) { $InputPath = Join-Path $scriptDirectory "..\public\shrek_pelicula.mkv" }
if (-not $OutputDirectory) { $OutputDirectory = Join-Path $scriptDirectory "..\public\video\fragments" }

function Invoke-Checked {
  param([string]$Executable, [string[]]$CommandArgs)
  & $Executable @CommandArgs
  if ($LASTEXITCODE -ne 0) {
    throw "$Executable terminó con código $LASTEXITCODE."
  }
}

function ConvertFrom-VttTimestamp {
  param([string]$Timestamp)
  $parts = $Timestamp.Split(":")
  $seconds = [double]::Parse($parts[-1], [Globalization.CultureInfo]::InvariantCulture)
  $minutes = [int]$parts[-2]
  $hours = if ($parts.Count -eq 3) { [int]$parts[0] } else { 0 }
  return ($hours * 3600) + ($minutes * 60) + $seconds
}

function Format-VttTimestamp {
  param([double]$Seconds)
  $hours = [Math]::Floor($Seconds / 3600)
  $remaining = $Seconds - ($hours * 3600)
  $minutes = [Math]::Floor($remaining / 60)
  $secondsPart = $remaining - ($minutes * 60)
  if ($hours -gt 0) {
    return [string]::Format([Globalization.CultureInfo]::InvariantCulture, "{0:00}:{1:00}:{2:00.000}", $hours, $minutes, $secondsPart)
  }
  return [string]::Format([Globalization.CultureInfo]::InvariantCulture, "{0:00}:{1:00.000}", $minutes, $secondsPart)
}

function Repair-And-TestVtt {
  param([string]$Path, [double]$Duration)
  $utf8 = New-Object Text.UTF8Encoding($false)
  $contents = [IO.File]::ReadAllText($Path, $utf8)
  $cuePattern = "(?m)^(?<start>(?:\d{2}:)?\d{2}:\d{2}\.\d{3})\s+-->\s+(?<end>(?:\d{2}:)?\d{2}:\d{2}\.\d{3})(?<settings>[^\r\n]*)$"
  $repaired = [regex]::Replace($contents, $cuePattern, {
    param($match)
    $start = ConvertFrom-VttTimestamp $match.Groups["start"].Value
    $end = ConvertFrom-VttTimestamp $match.Groups["end"].Value
    if ($start -ge $Duration) { throw "Un subtítulo comienza fuera del fragmento: $start s." }
    $safeEnd = [Math]::Min($end, $Duration)
    return "$(Format-VttTimestamp $start) --> $(Format-VttTimestamp $safeEnd)$($match.Groups['settings'].Value)"
  })
  [IO.File]::WriteAllText($Path, $repaired, $utf8)
  $cues = [regex]::Matches($repaired, $cuePattern)
  if ($cues.Count -eq 0) { throw "El WebVTT no contiene cues: $Path" }
  $lastEnd = ConvertFrom-VttTimestamp $cues[$cues.Count - 1].Groups["end"].Value
  if ($lastEnd -gt ($Duration + 0.001)) { throw "El WebVTT supera la duración del fragmento: $Path" }
}

foreach ($tool in @("ffmpeg", "ffprobe")) {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
    throw "No se encontró $tool en PATH."
  }
}

$source = (Resolve-Path -LiteralPath $InputPath).Path
$destination = [IO.Path]::GetFullPath($OutputDirectory)
$probeJson = (& ffprobe -v error -show_format -show_streams -of json -- $source | Out-String)
if ($LASTEXITCODE -ne 0) { throw "ffprobe no pudo inspeccionar $source." }
$probe = $probeJson | ConvertFrom-Json
$requiredEnd = 4980.0
$sourceDuration = [double]::Parse($probe.format.duration, [Globalization.CultureInfo]::InvariantCulture)
if ($sourceDuration -lt $requiredEnd) {
  throw "El archivo dura $sourceDuration segundos y no alcanza el corte final de $requiredEnd segundos."
}

$video = @($probe.streams | Where-Object codec_type -eq "video")[0]
$audioStreams = @($probe.streams | Where-Object codec_type -eq "audio")
$spanishAudio = @($audioStreams | Where-Object { $_.tags.language -in @("spa", "es") })
$audio = @($spanishAudio | Where-Object { $_.disposition.default -eq 1 })[0]
if (-not $audio) { $audio = $spanishAudio[0] }
if (-not $audio) { $audio = @($audioStreams | Where-Object { $_.disposition.default -eq 1 })[0] }
if (-not $audio) { $audio = $audioStreams[0] }
if (-not $video -or -not $audio) { throw "El archivo necesita al menos una pista de video y una de audio." }

$textSubtitleCodecs = @("ass", "ssa", "subrip", "webvtt", "mov_text")
$subtitleStreams = @($probe.streams | Where-Object { $_.codec_type -eq "subtitle" -and $_.codec_name -in $textSubtitleCodecs })
$spanishSubtitles = @($subtitleStreams | Where-Object { $_.tags.language -in @("spa", "es") })
$subtitle = $spanishSubtitles[0]
$audioLanguage = if ($audio.tags.language) { $audio.tags.language } else { "und" }

$cuts = @(
  @{ Number = 1; Start = "00:00:00"; Duration = 711 },
  @{ Number = 2; Start = "00:11:51"; Duration = 712 },
  @{ Number = 3; Start = "00:23:43"; Duration = 711 },
  @{ Number = 4; Start = "00:35:34"; Duration = 712 },
  @{ Number = 5; Start = "00:47:26"; Duration = 711 },
  @{ Number = 6; Start = "00:59:17"; Duration = 712 },
  @{ Number = 7; Start = "01:11:09"; Duration = 711 }
)

New-Item -ItemType Directory -Force -Path $destination | Out-Null
Write-Host "Fuente: $source"
Write-Host "Duración fuente: $sourceDuration s"
Write-Host "Audio elegido: stream $($audio.index), idioma $audioLanguage, codec $($audio.codec_name)"
if ($subtitle) { Write-Host "Subtítulos elegidos: stream $($subtitle.index), idioma $($subtitle.tags.language), codec $($subtitle.codec_name)" }
else { Write-Host "No se encontró una pista de subtítulos de texto en español compatible." }

$results = foreach ($cut in $cuts) {
  $number = "{0:D2}" -f $cut.Number
  $mp4 = Join-Path $destination "shrek-nivel-$number.mp4"
  $vtt = Join-Path $destination "shrek-nivel-$number.es.vtt"

  if (-not $ValidateOnly -and -not $SubtitlesOnly) {
    if ((Test-Path -LiteralPath $mp4) -and -not $Force) {
      Write-Host "Se conserva el archivo existente: $mp4"
    } else {
      Write-Host "Generando fragmento $number..."
      $overwrite = if ($Force) { "-y" } else { "-n" }
      $videoArgs = @(
        "-hide_banner", $overwrite, "-ss", $cut.Start, "-i", $source, "-t", "$($cut.Duration)",
        "-map", "0:$($video.index)", "-map", "0:$($audio.index)", "-sn", "-map_metadata", "-1",
        "-vf", "scale=w='min(1280,iw)':h=-2", "-c:v", "libx264", "-preset", "fast", "-crf", "23",
        "-pix_fmt", "yuv420p", "-profile:v", "high", "-level:v", "4.0", "-g", "48", "-keyint_min", "48", "-sc_threshold", "0",
        "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-metadata:s:a:0", "language=$audioLanguage",
        "-disposition:a:0", "default", "-movflags", "+faststart", $mp4
      )
      Invoke-Checked ffmpeg $videoArgs
    }

  }

  if (-not $ValidateOnly -and $subtitle) {
      if ((Test-Path -LiteralPath $vtt) -and -not $Force -and -not $SubtitlesOnly) {
        Write-Host "Se conserva el subtítulo existente: $vtt"
      } else {
        $overwrite = if ($Force -or $SubtitlesOnly) { "-y" } else { "-n" }
        $subtitleArgs = @(
          "-hide_banner", $overwrite, "-ss", $cut.Start, "-i", $source, "-t", "$($cut.Duration)",
          "-map", "0:$($subtitle.index)", "-c:s", "webvtt", "-f", "webvtt", $vtt
        )
        Invoke-Checked ffmpeg $subtitleArgs
      }
  }
  if ($subtitle -and (Test-Path -LiteralPath $vtt)) { Repair-And-TestVtt $vtt $cut.Duration }

  if (-not (Test-Path -LiteralPath $mp4)) { throw "Falta el fragmento esperado: $mp4" }
  $outputProbeJson = (& ffprobe -v error -show_entries format=duration,size:stream=codec_name,codec_type,width,height -of json -- $mp4 | Out-String)
  if ($LASTEXITCODE -ne 0) { throw "ffprobe no pudo validar $mp4." }
  $outputProbe = $outputProbeJson | ConvertFrom-Json
  $actualDuration = [double]::Parse($outputProbe.format.duration, [Globalization.CultureInfo]::InvariantCulture)
  if ([Math]::Abs($actualDuration - $cut.Duration) -gt 0.6) {
    throw "El fragmento $number dura $actualDuration s; se esperaban $($cut.Duration) s."
  }
  $videoOutput = @($outputProbe.streams | Where-Object codec_type -eq "video")[0]
  $audioOutput = @($outputProbe.streams | Where-Object codec_type -eq "audio")[0]
  if ($videoOutput.codec_name -ne "h264" -or $audioOutput.codec_name -ne "aac") {
    throw "El fragmento $number no contiene H.264 + AAC."
  }
  $nullSink = if ($env:OS -eq "Windows_NT") { "NUL" } else { "/dev/null" }
  Invoke-Checked ffmpeg @("-v", "error", "-xerror", "-i", $mp4, "-map", "0:v:0", "-map", "0:a:0", "-f", "null", $nullSink)

  [PSCustomObject]@{
    Fragmento = $cut.Number
    Ruta = $mp4
    DuracionSegundos = [Math]::Round($actualDuration, 3)
    TamanoBytes = [long]$outputProbe.format.size
    Video = "$($videoOutput.codec_name) $($videoOutput.width)x$($videoOutput.height)"
    Audio = $audioOutput.codec_name
    Subtitulos = if ($subtitle -and (Test-Path -LiteralPath $vtt)) { $vtt } else { $null }
  }
}

$results | Format-Table -AutoSize
