@echo off
setlocal
cd /d "%~dp0..\business-backend-java"

set "MAVEN_CMD="
for /f "delims=" %%M in ('where mvn.cmd 2^>nul') do (
  if not defined MAVEN_CMD set "MAVEN_CMD=%%M"
)

if not defined MAVEN_CMD (
  for /f "delims=" %%M in ('dir /s /b "%USERPROFILE%\.m2\wrapper\dists\mvn.cmd" 2^>nul') do (
    set "MAVEN_CMD=%%M"
  )
)

if not defined MAVEN_CMD (
  echo Maven was not found. Open business-backend-java\pom.xml in IDEA and run NorthwestClimateApplication.
  exit /b 1
)

"%MAVEN_CMD%" spring-boot:run
