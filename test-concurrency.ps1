$headers = @{"Idempotency-Key"="concurrent-key-1"}
$body = '{"amount": 1000}'
$url = "http://localhost:3000/demo/slow-payment"

Write-Host "Firing Request 1..."
$job1 = Start-Job -ScriptBlock {
    param($url, $headers, $body)
    Invoke-RestMethod -Method Post -Uri $url -Headers $headers -ContentType "application/json" -Body $body
} -ArgumentList $url, $headers, $body

Start-Sleep -Milliseconds 200

Write-Host "Firing Request 2..."
$job2 = Start-Job -ScriptBlock {
    param($url, $headers, $body)
    Invoke-RestMethod -Method Post -Uri $url -Headers $headers -ContentType "application/json" -Body $body
} -ArgumentList $url, $headers, $body

Write-Host "Waiting for results..."
$res1 = Wait-Job $job1 | Receive-Job
$res2 = Wait-Job $job2 | Receive-Job

Write-Host "Request 1 ID: $($res1.id)"
Write-Host "Request 2 ID: $($res2.id)"
Write-Host "Request 1 Timestamp: $($res1.timestamp)"
Write-Host "Request 2 Timestamp: $($res2.timestamp)"

if ($res1.id -eq $res2.id) {
    Write-Host "SUCCESS: Both requests returned the same ID"
} else {
    Write-Host "FAILURE: Requests returned different IDs"
}
