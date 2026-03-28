# Azure App Service Environment Variables Setup Script
#
# Public-safe template:
# 1. Update the resource group and app name.
# 2. Replace every placeholder value before running.
# 3. Keep real secrets in your secure local shell or Azure Key Vault, not in git.

$resourceGroup = "YOUR_RESOURCE_GROUP_NAME"
$appServiceName = "YOUR_APP_SERVICE_NAME"

if ($resourceGroup -eq "YOUR_RESOURCE_GROUP_NAME" -or $appServiceName -eq "YOUR_APP_SERVICE_NAME") {
    Write-Host "ERROR: Update `$resourceGroup and `$appServiceName before running this script." -ForegroundColor Red
    exit 1
}

$appSettings = @{
    "SMTP_HOST" = "smtp.gmail.com"
    "SMTP_PORT" = "587"
    "SMTP_SECURE" = "false"
    "SMTP_USER" = "<your-smtp-username>"
    "SMTP_PASS" = "<your-smtp-password>"
    "PORT" = "4000"
    "EMAIL_FROM_NAME" = "OffbeatTrips"
    "EMAIL_FROM" = "<verified-sender@example.com>"
    "ADMIN_EMAILS" = "ops@example.com,admin@example.com"
    "ADMIN_PASSWORDS" = "<strong-password-1>,<strong-password-2>"
    "ADMIN_RESET_TOKEN" = "<strong-reset-token>"
    "JWT_SECRET" = "<strong-jwt-secret>"
    "JWT_EXPIRES" = "8h"
    "GOOGLE_SHEET_ID" = "<google-sheet-id>"
    "GOOGLE_SERVICE_ACCOUNT_JSON" = "<paste-single-line-service-account-json>"
    "AZURE_SQL_USER" = "<azure-sql-user>"
    "AZURE_SQL_PASSWORD" = "<azure-sql-password>"
    "AZURE_SQL_SERVER" = "<azure-sql-server>.database.windows.net"
    "AZURE_SQL_DATABASE" = "<azure-sql-database>"
    "BA_LEADS_AUTO_SYNC" = "true"
    "BA_LEADS_SYNC_INTERVAL_MS" = "300000"
    "TWILIO_ACCOUNT_SID" = "<twilio-account-sid>"
    "TWILIO_AUTH_TOKEN" = "<twilio-auth-token>"
    "TWILIO_WHATSAPP_NUMBER" = "whatsapp:+14155238886"
    "WHATSAPP_DEFAULT_NUMBER" = "<support-whatsapp-number>"
}

$placeholders = $appSettings.GetEnumerator() | Where-Object {
    $_.Value -match '^<.*>$' -or $_.Value -like "YOUR_*"
}

if ($placeholders.Count -gt 0) {
    Write-Host "ERROR: Replace placeholder values before running the deployment script." -ForegroundColor Red
    $placeholders | ForEach-Object { Write-Host " - $($_.Key)" -ForegroundColor Yellow }
    exit 1
}

$settingsArray = @()
foreach ($key in $appSettings.Keys) {
    $settingsArray += "$key=$($appSettings[$key])"
}

try {
    Write-Host "Applying $($settingsArray.Count) app settings to $appServiceName..." -ForegroundColor Cyan

    az webapp config appsettings set `
        --resource-group $resourceGroup `
        --name $appServiceName `
        --settings $settingsArray

    if ($LASTEXITCODE -ne 0) {
        Write-Host "ERROR: Azure CLI failed while setting app settings." -ForegroundColor Red
        exit 1
    }

    Write-Host "Success: App settings updated." -ForegroundColor Green
    Write-Host "Next steps:" -ForegroundColor Cyan
    Write-Host "  1. Restart the App Service."
    Write-Host "  2. Verify environment variables in Azure Portal."
    Write-Host "  3. Smoke-test the deployed application."
}
catch {
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
