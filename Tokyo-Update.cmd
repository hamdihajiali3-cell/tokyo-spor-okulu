@echo off
setlocal
where gh >nul 2>&1 || (echo Install GitHub CLI first. & pause & exit /b 1)
gh auth status || (echo Sign in using gh auth login. & pause & exit /b 1)
gh workflow run deploy.yml --repo hamdihajiali3-cell/tokyo-spor-okulu --ref main || (echo Deployment could not be started. & pause & exit /b 1)
echo Deployment requested. Check GitHub Actions for its final status.
start "" "https://github.com/hamdihajiali3-cell/tokyo-spor-okulu/actions"
pause
