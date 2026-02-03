# Stop any running Ollama instance
Write-Host "Stopping any running Ollama instances..."
Get-Process ollama -ErrorAction SilentlyContinue | Stop-Process -Force

# Set the environment variable to allow all origins
$env:OLLAMA_ORIGINS = "*"

# Start Ollama serve
Write-Host "Starting Ollama with OLLAMA_ORIGINS='*'"
Write-Host "Please keep this window open while using the extension."
ollama serve
