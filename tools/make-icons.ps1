Add-Type -AssemblyName System.Drawing
New-Item -ItemType Directory -Force -Path "$PSScriptRoot\..\icons" | Out-Null
foreach ($size in 192, 512) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.ColorTranslator]::FromHtml('#0f1115'))
  $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml('#6aa8ff'))
  $heights = 0.25, 0.5, 0.7, 0.5, 0.25
  $bw = $size * 0.09; $gap = $size * 0.06
  $total = 5 * $bw + 4 * $gap; $x = ($size - $total) / 2
  foreach ($h in $heights) {
    $bh = $size * $h; $y = ($size - $bh) / 2
    $g.FillRectangle($brush, [single]$x, [single]$y, [single]$bw, [single]$bh)
    $x += $bw + $gap
  }
  $bmp.Save("$PSScriptRoot\..\icons\icon-$size.png", [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}
