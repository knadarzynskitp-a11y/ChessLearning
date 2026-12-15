$key = "$env:USERPROFILE\.ssh\mikrus_chesslearning"
$server = "root@jakub167.mikrus.xyz"
$port = 10167
$tar = "$env:TEMP\chesslearning.tar"

function Assert-Success($step)
{
    if ($LASTEXITCODE -ne 0)
    {
        Write-Host "Blad: $step" -ForegroundColor Red
        exit 1
    }
}

Set-Location $PSScriptRoot

docker compose -f compose.prod.yaml build backend frontend
Assert-Success "budowanie obrazow"

docker save -o $tar chesslearning-backend:prod chesslearning-frontend:prod
Assert-Success "zapis obrazow"

scp -i $key -P $port $tar compose.prod.yaml "${server}:chesslearning/"
Assert-Success "wysylanie na serwer"

ssh -i $key -p $port $server "cd ~/chesslearning && docker load -i chesslearning.tar && rm chesslearning.tar && docker compose -f compose.prod.yaml up -d --no-build --wait && docker image prune -f"
Assert-Success "uruchamianie na serwerze"

Remove-Item $tar
Write-Host "Gotowe: https://chess.toadres.pl" -ForegroundColor Green
