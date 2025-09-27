# WhatsApp Contact Exporter

A Node.js application to extract and export WhatsApp contacts using whatsapp-web.js automation.

## Features

- 📱 Export WhatsApp contacts using browser automation
- 🔍 Access all your chats and contacts through WhatsApp Web
- 📊 Export contacts in multiple formats (CSV, JSON)
- 🤖 Automated QR code authentication
- 📈 Generate detailed export reports

## Prerequisites

- Node.js (v12 or higher)
- WhatsApp account with access to WhatsApp Web
- Google Chrome/Chromium browser

## Installation

1. Clone this repository:
```bash
git clone https://github.com/appoodeh/export-whatsapp-contacts.git
cd export-whatsapp-contacts
```

2. Install dependencies:
```bash
npm install
```

## Usage

### Export WhatsApp Contacts

Run the main export script:

```bash
node export-whatsapp-web.js
```

### Simple Web Export

For a simplified export process:

```bash
node export-simple-web.js
```

## How It Works

1. The application launches a headless Chrome browser
2. Connects to WhatsApp Web using puppeteer automation
3. Displays a QR code for authentication (first time only)
4. Scans and extracts contact information from your chats
5. Exports the data to CSV and JSON formats
6. Generates a detailed export report

## Output Files

- `contacts-web.csv` - Contact data in CSV format
- `contacts-web.json` - Contact data in JSON format  
- `export-report.json` - Detailed export statistics and metadata

## Authentication

The application uses `LocalAuth` strategy which stores authentication data locally in `.wwebjs_auth/` directory. This means you only need to scan the QR code once.

## Dependencies

- **whatsapp-web.js**: WhatsApp Web API automation
- **qrcode-terminal**: Display QR codes in terminal for authentication

## Important Notes

- ⚠️ This tool accesses your personal WhatsApp data. Use responsibly.
- 🔒 Authentication data is stored locally and never shared
- 📱 Requires an active WhatsApp account with Web access enabled
- 🌐 Internet connection required for WhatsApp Web functionality

## Troubleshooting

### QR Code Not Displaying
- Ensure your terminal supports QR code display
- Try running in a different terminal application

### Authentication Issues
- Delete `.wwebjs_auth/` folder and try again
- Check that WhatsApp Web is enabled on your phone

### Export Errors
- Verify stable internet connection
- Ensure WhatsApp account has proper permissions

## License

ISC

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## Disclaimer

This project is for educational and personal use only. Please respect WhatsApp's Terms of Service and use this tool responsibly. The authors are not responsible for any misuse of this software.