$path = "C:\Users\PC\.gemini\antigravity\scratch\translator_app"
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, 8081)
$listener.Start()
Write-Host "Raw TCP Server running on port 8081"
try {
    while ($true) {
        $client = $listener.AcceptTcpClient()
        $stream = $client.GetStream()
        $reader = [System.IO.StreamReader]::new($stream)
        $req = $reader.ReadLine()
        
        if ($req -match "GET /(.*) HTTP") {
            $file = $matches[1]
            if ($file -eq "" -or $file -match "^[?#]") { $file = "index.html" }
            $file = $file.Split('?')[0]
            $localFilePath = Join-Path $path $file
            
            if (Test-Path $localFilePath -PathType Leaf) {
                $content = [System.IO.File]::ReadAllBytes($localFilePath)
                $type = "text/html"
                if ($file.EndsWith(".css")) { $type = "text/css" }
                if ($file.EndsWith(".js")) { $type = "application/javascript" }
                
                $header = "HTTP/1.1 200 OK`r`nContent-Type: $type; charset=utf-8`r`nContent-Length: $($content.Length)`r`nConnection: close`r`n`r`n"
                $headerBytes = [System.Text.Encoding]::UTF8.GetBytes($header)
                $stream.Write($headerBytes, 0, $headerBytes.Length)
                $stream.Write($content, 0, $content.Length)
            } else {
                $header = "HTTP/1.1 404 Not Found`r`nConnection: close`r`n`r`n"
                $headerBytes = [System.Text.Encoding]::UTF8.GetBytes($header)
                $stream.Write($headerBytes, 0, $headerBytes.Length)
            }
        }
        $client.Close()
    }
} finally {
    $listener.Stop()
}
