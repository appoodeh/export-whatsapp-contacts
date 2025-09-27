const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const fs = require('fs');

console.log('🚀 WhatsApp Web Contact Extractor');
console.log('📱 Using whatsapp-web.js with real browser automation');
console.log('💡 This should access all your chats and contacts\n');

// Create WhatsApp client
const client = new Client({
    authStrategy: new LocalAuth({
        clientId: "contact-exporter"
    }),
    puppeteer: {
        headless: true, // Set to false if you want to see the browser
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--disable-gpu'
        ]
    }
});

let contacts = new Map();
let chats = [];
let isReady = false;

// Generate QR code for authentication
client.on('qr', (qr) => {
    console.log('📱 Scan this QR code with WhatsApp:');
    qrcode.generate(qr, { small: true });
    console.log('\n⏳ Waiting for QR code scan...');
});

// Client is ready
client.on('ready', async () => {
    console.log('✅ WhatsApp Web Client is ready!');
    isReady = true;
    
    console.log('📊 Starting comprehensive contact extraction...\n');
    
    try {
        await extractAllContacts();
    } catch (error) {
        console.error('❌ Error during extraction:', error);
        process.exit(1);
    }
});

// Authentication successful
client.on('authenticated', () => {
    console.log('🔑 Authentication successful!');
});

// Authentication failure
client.on('auth_failure', msg => {
    console.error('❌ Authentication failed:', msg);
    process.exit(1);
});

// Client disconnected
client.on('disconnected', (reason) => {
    console.log('❌ Client was logged out:', reason);
    process.exit(1);
});

async function extractAllContacts() {
    try {
        console.log('📋 Step 1: Getting all chats...');
        chats = await client.getChats();
        console.log(`✅ Found ${chats.length} chats`);

        console.log('📱 Step 2: Getting contacts from chats...');
        let contactCount = 0;
        let groupCount = 0;

        for (let i = 0; i < chats.length; i++) {
            const chat = chats[i];
            
            // Progress indicator
            if (i % 100 === 0 || i === chats.length - 1) {
                console.log(`📊 Processing chat ${i + 1}/${chats.length} (${Math.round((i + 1) / chats.length * 100)}%)`);
            }

            try {
                if (chat.isGroup) {
                    groupCount++;
                    // For group chats, get all participants
                    const participants = chat.participants || [];
                    
                    for (const participant of participants) {
                        if (participant.id && participant.id._serialized) {
                            const contact = await client.getContactById(participant.id._serialized);
                            if (contact && !contact.isMe) {
                                addContactToMap(contact, 'group_participant');
                                contactCount++;
                            }
                        }
                    }
                } else {
                    // For individual chats, get the contact
                    const contact = await chat.getContact();
                    if (contact && !contact.isMe) {
                        addContactToMap(contact, 'individual_chat');
                        contactCount++;
                    }
                }
            } catch (chatError) {
                // Skip problematic chats
                console.log(`⚠️ Skipped chat ${i + 1}: ${chatError.message}`);
            }

            // Small delay to avoid overwhelming WhatsApp
            if (i % 50 === 0) {
                await new Promise(resolve => setTimeout(resolve, 100));
            }
        }

        console.log(`\n📊 Extraction Summary:`);
        console.log(`   • Total chats processed: ${chats.length}`);
        console.log(`   • Individual chats: ${chats.length - groupCount}`);
        console.log(`   • Group chats: ${groupCount}`);
        console.log(`   • Unique contacts found: ${contacts.size}`);

        console.log('\n📱 Step 3: Getting additional contact information...');
        
        // Try to get all contacts directly (this might include phone book contacts)
        try {
            const allContacts = await client.getContacts();
            console.log(`📞 Found ${allContacts.length} contacts from phone book`);
            
            for (const contact of allContacts) {
                if (!contact.isMe && contact.id && contact.id._serialized) {
                    addContactToMap(contact, 'phonebook');
                }
            }
            
            console.log(`📊 Total unique contacts after adding phone book: ${contacts.size}`);
        } catch (contactError) {
            console.log('⚠️ Could not get phone book contacts:', contactError.message);
        }

        // Export the contacts
        await exportContacts();

    } catch (error) {
        console.error('❌ Error in extraction process:', error);
        throw error;
    }
}

function addContactToMap(contact, source) {
    if (!contact || !contact.id || contact.isMe) return;

    const phoneNumber = contact.number || contact.id.user || '';
    const key = contact.id._serialized;

    // Skip if we already have this contact with better info
    const existing = contacts.get(key);
    if (existing && existing.name && !contact.name) return;

    const contactData = {
        id: contact.id._serialized,
        number: phoneNumber,
        name: contact.name || contact.pushname || '',
        pushName: contact.pushname || '',
        shortName: contact.shortName || '',
        isGroup: contact.isGroup || false,
        isUser: contact.isUser || true,
        isMyContact: contact.isMyContact || false,
        isWAContact: contact.isWAContact || false,
        profilePicUrl: '', // We'll skip profile pics for performance
        source: source,
        lastSeen: new Date().toISOString()
    };

    contacts.set(key, contactData);
}

async function exportContacts() {
    console.log('\n📂 Step 4: Exporting contacts...');

    const contactArray = Array.from(contacts.values());
    
    // Filter out groups and invalid entries
    const validContacts = contactArray.filter(contact => 
        !contact.isGroup && 
        contact.number && 
        contact.number.length >= 10
    );

    // Sort by name, then by number
    validContacts.sort((a, b) => {
        const nameA = a.name || a.pushName || a.number;
        const nameB = b.name || b.pushName || b.number;
        return nameA.localeCompare(nameB);
    });

    // Export JSON
    fs.writeFileSync('contacts-web.json', JSON.stringify(validContacts, null, 2));
    
    // Export CSV
    const csvHeader = 'Number,Name,Push Name,Short Name,Is My Contact,Is WA Contact,Source,Last Seen\n';
    const csvRows = validContacts.map(c => 
        `"${c.number}","${c.name || ''}","${c.pushName || ''}","${c.shortName || ''}","${c.isMyContact ? 'Yes' : 'No'}","${c.isWAContact ? 'Yes' : 'No'}","${c.source}","${c.lastSeen}"`
    ).join('\n');
    fs.writeFileSync('contacts-web.csv', csvHeader + csvRows);

    // Export detailed report
    const report = {
        exportDate: new Date().toISOString(),
        totalChatsProcessed: chats.length,
        totalContactsFound: contactArray.length,
        validContactsExported: validContacts.length,
        statistics: {
            withNames: validContacts.filter(c => c.name).length,
            withPushNames: validContacts.filter(c => c.pushName).length,
            myContacts: validContacts.filter(c => c.isMyContact).length,
            waContacts: validContacts.filter(c => c.isWAContact).length
        },
        sources: {}
    };

    // Group by source
    validContacts.forEach(contact => {
        report.sources[contact.source] = (report.sources[contact.source] || 0) + 1;
    });

    fs.writeFileSync('export-report.json', JSON.stringify(report, null, 2));

    console.log(`\n✅ Export completed successfully!`);
    console.log(`📄 Files created:`);
    console.log(`   • contacts-web.json (${validContacts.length} contacts)`);
    console.log(`   • contacts-web.csv (spreadsheet format)`);
    console.log(`   • export-report.json (detailed statistics)`);

    console.log(`\n📊 Final Statistics:`);
    console.log(`   • Total contacts exported: ${validContacts.length}`);
    console.log(`   • Contacts with names: ${report.statistics.withNames}`);
    console.log(`   • Contacts with push names: ${report.statistics.withPushNames}`);
    console.log(`   • Your saved contacts: ${report.statistics.myContacts}`);
    console.log(`   • WhatsApp contacts: ${report.statistics.waContacts}`);

    console.log(`\n📊 Sources:`);
    Object.entries(report.sources).forEach(([source, count]) => {
        console.log(`   • ${source}: ${count} contacts`);
    });

    if (validContacts.length > 0) {
        console.log(`\n📋 Sample contacts:`);
        validContacts.slice(0, 5).forEach(contact => {
            const displayName = contact.name || contact.pushName || 'No name';
            console.log(`   • ${displayName} (${contact.number}) - ${contact.source}`);
        });
        if (validContacts.length > 5) {
            console.log(`   ... and ${validContacts.length - 5} more`);
        }
    }

    console.log('\n🎉 Contact extraction complete!');
    
    // Close the client
    await client.destroy();
    process.exit(0);
}

// Handle process termination
process.on('SIGINT', async () => {
    console.log('\n⏹️ Process interrupted. Cleaning up...');
    if (isReady) {
        await client.destroy();
    }
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('\n⏹️ Process terminated. Cleaning up...');
    if (isReady) {
        await client.destroy();
    }
    process.exit(0);
});

// Start the client
console.log('🔄 Starting WhatsApp Web client...');
client.initialize();