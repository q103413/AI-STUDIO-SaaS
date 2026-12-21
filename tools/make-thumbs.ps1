$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Drawing

$root = 'C:\aistudio\frontend\public\thumbs'
if (-not (Test-Path $root)) { New-Item -ItemType Directory -Path $root | Out-Null }
$tmp = Join-Path $env:TEMP 'aistudio-thumbs-raw'
if (-not (Test-Path $tmp)) { New-Item -ItemType Directory -Path $tmp | Out-Null }

$map = [ordered]@{
  'ecom-1'     = 'https://aka.doubaocdn.com/s/hOfVlte3uR'
  'ecom-2'     = 'https://aka.doubaocdn.com/s/LfTzz6Ui82'
  'ecom-3'     = 'https://aka.doubaocdn.com/s/Ouy09zHd2I'
  'pet-1'      = 'https://aka.doubaocdn.com/s/SnyOQbjNYC'
  'pet-2'      = 'https://aka.doubaocdn.com/s/FAilWeiW6q'
  'pet-3'      = 'https://aka.doubaocdn.com/s/0gYSbjed0N'
  'finance-1'  = 'https://aka.doubaocdn.com/s/rsgMV36pD7'
  'finance-2'  = 'https://aka.doubaocdn.com/s/lZVsGVUaik'
  'music-1'    = 'https://aka.doubaocdn.com/s/EfPankJAcn'
  'music-2'    = 'https://aka.doubaocdn.com/s/WR61YiFvBl'
  'comic-1'    = 'https://aka.doubaocdn.com/s/HbryPKVrZX'
  'comic-2'    = 'https://aka.doubaocdn.com/s/cEIdNBPZje'
  'portrait-1' = 'https://aka.doubaocdn.com/s/EkrUv3oWnJ'
  'portrait-2' = 'https://aka.doubaocdn.com/s/9VlnF4C3o3'
  'portrait-3' = 'https://aka.doubaocdn.com/s/Vt1ivLJz23'
  'guochao-1'  = 'https://aka.doubaocdn.com/s/Fy2qbUMclQ'
  'guochao-2'  = 'https://aka.doubaocdn.com/s/SUkX3Mm5U1'
}

$tw = 640; $th = 480

foreach ($k in $map.Keys) {
  $raw = Join-Path $tmp "$k.png"
  Invoke-WebRequest -Uri $map[$k] -OutFile $raw -UseBasicParsing
  $img = [System.Drawing.Image]::FromFile($raw)
  try {
    # center-crop to 4:3
    $sw = $img.Width; $sh = $img.Height
    $targetRatio = $tw / $th
    if (($sw / $sh) -gt $targetRatio) {
      $cw = [int]($sh * $targetRatio); $ch = $sh
    } else {
      $cw = $sw; $ch = [int]($sw / $targetRatio)
    }
    $sx = [int](($sw - $cw) / 2); $sy = [int](($sh - $ch) / 2)

    $bmp = New-Object System.Drawing.Bitmap($tw, $th)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $g.Clear([System.Drawing.Color]::FromArgb(15,17,23))
    $dest = New-Object System.Drawing.Rectangle(0, 0, $tw, $th)
    $g.DrawImage($img, $dest, $sx, $sy, $cw, $ch, [System.Drawing.GraphicsUnit]::Pixel)
    $g.Dispose()

    $codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
    $ep = New-Object System.Drawing.Imaging.EncoderParameters(1)
    $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]82)
    $out = Join-Path $root "$k.jpg"
    $bmp.Save($out, $codec, $ep)
    $bmp.Dispose()
    Write-Output ("OK  {0}  {1} bytes" -f $k, (Get-Item $out).Length)
  } finally {
    $img.Dispose()
    Remove-Item $raw -Force
  }
}
Remove-Item $tmp -Force -Recurse -ErrorAction SilentlyContinue
Write-Output 'DONE'
