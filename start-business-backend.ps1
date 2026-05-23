$ErrorActionPreference = 'Stop'

$Root = 'C:\Users\27730\Desktop\j'
$BackendDir = Join-Path $Root 'business-backend-java'

Set-Location $BackendDir

$MavenCommand = Get-Command mvn -ErrorAction SilentlyContinue
if ($MavenCommand) {
    & $MavenCommand.Source spring-boot:run
    exit $LASTEXITCODE
}

$LocalMaven = Get-ChildItem -Path "$env:USERPROFILE\.m2\wrapper\dists" -Recurse -Filter mvn.cmd -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending |
    Select-Object -First 1

if (-not $LocalMaven) {
    throw 'Maven was not found. Open business-backend-java/pom.xml in IDEA and run NorthwestClimateApplication, or install Maven and retry this script.'
}

& $LocalMaven.FullName spring-boot:run
