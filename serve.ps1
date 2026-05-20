
$basePort = 8004
$maxAttempts = 20
$listener = $null
$port = $null

for ($i = 0; $i -lt $maxAttempts; $i++) {
    $candidatePort = $basePort + $i
    $candidateListener = New-Object System.Net.HttpListener
    $candidateListener.Prefixes.Add("http://localhost:$candidatePort/")
    try {
        $candidateListener.Start()
        $listener = $candidateListener
        $port = $candidatePort
        break
    } catch {
        try { $candidateListener.Close() } catch {}
    }
}

if (-not $listener -or -not $port) {
    throw "Failed to start server. No available port found in range $basePort-$($basePort + $maxAttempts - 1)."
}

try {
    Write-Host "Server started on http://localhost:$port/"
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response
        
        $response.Headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        $response.Headers["Pragma"] = "no-cache"
        $response.Headers["Expires"] = "0"
        
        $urlPath = $request.Url.LocalPath
        if ($urlPath -eq "/") { $urlPath = "/index.html" }
        
        # Security: prevent directory traversal
        $decodedPath = [System.Uri]::UnescapeDataString($urlPath)
        $safePath = $decodedPath.Replace("..", "").TrimStart('/')
        $filePath = Join-Path (Get-Location) $safePath
        
        if (Test-Path $filePath -PathType Leaf) {
            $extension = [System.IO.Path]::GetExtension($filePath).ToLower()
            $content = [System.IO.File]::ReadAllBytes($filePath)

            $contentType = switch ($extension) {
                ".html" { "text/html; charset=utf-8" }
                ".css"  { "text/css" }
                ".js"   { "application/javascript" }
                ".png"  { "image/png" }
                ".jpg"  { "image/jpeg" }
                ".jpeg" { "image/jpeg" }
                ".avif" { "image/avif" }
                ".webp" { "image/webp" }
                ".gif"  { "image/gif" }
                ".svg"  { "image/svg+xml" }
                default { "application/octet-stream" }
            }

            $sigLen = [Math]::Min($content.Length, 64)
            $sig = if ($sigLen -gt 0) { [System.Text.Encoding]::ASCII.GetString($content, 0, $sigLen) } else { "" }
            if (($extension -eq ".jpg" -or $extension -eq ".jpeg") -and ($sig -match "ftypavif" -or $sig -match "ftypavis")) {
                $contentType = "image/avif"
            } elseif (($extension -eq ".jpg" -or $extension -eq ".jpeg") -and $sig.StartsWith("RIFF") -and ($sig -match "WEBP")) {
                $contentType = "image/webp"
            }

            $response.ContentType = $contentType
            $response.ContentLength64 = $content.Length
            $response.OutputStream.Write($content, 0, $content.Length)
        } else {
            $response.StatusCode = 404
            $errorMessage = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $urlPath")
            $response.OutputStream.Write($errorMessage, 0, $errorMessage.Length)
        }
        $response.Close()
    }
} finally {
    if ($listener) {
        try {
            if ($listener.IsListening) { $listener.Stop() }
        } catch {}
        try { $listener.Close() } catch {}
    }
}
