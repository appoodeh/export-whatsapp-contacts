const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const fs = require('fs');

console.log('🚀 Simple WhatsApp Web Contact Extractor');
console.log('📱 Using whatsapp-web.js - lighter version');
console.log('💡 This will extract contacts from your recent chats\n');

// Create WhatsApp client with simpler config
const client = new Client({
    authStrategy: new LocalAuth({
        clientId: "simple-exporter"
    }),
    puppeteer: {
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    }
});

let contacts = new Map();

// Generate QR code for authentication
client.on('qr', (qr) => {
    console.log('📱 Scan this QR code with WhatsApp:');
    qrcode.generate(qr, { small: true });
    console.log('\n⏳ Waiting for QR code scan...');
});

// Client is ready
client.on('ready', async () => {
    console.log('✅ WhatsApp Web Client is ready!\n');
    
    try {
        await simpleExtraction();
    } catch (error) {
        console.error('❌ Error:', error);
        process.exit(1);
    }
});

client.on('authenticated', () => {
    console.log('🔑 Authentication successful!');
});

client.on('auth_failure', msg => {
    console.error('❌ Authentication failed:', msg);
    process.exit(1);
});

async function simpleExtraction() {
    console.log('📋 Getting chats...');
    const chats = await client.getChats();
    console.log(`✅ Found ${chats.length} chats\n`);

    console.log('📱 Extracting contacts (this may take a few minutes)...');
    
    let processed = 0;
    
    for (const chat of chats) {
        processed++;
        
        // Show progress every 50 chats
        if (processed % 50 === 0 || processed === chats.length) {
            console.log(`📊 Processed ${processed}/${chats.length} chats (${Math.round(processed/chats.length*100)}%) - Found ${contacts.size} contacts`);
        }

        try {
            if (!chat.isGroup) {
                // Individual chat - get the contact
                const contact = await chat.getContact();
                if (contact && !contact.isMe) {
                    addContact(contact, 'individual_chat');
                }
            } else {
                // Group chat - get participants (limit to avoid overload)
                if (chat.participants && chat.participants.length <= 50) {
                    for (const participant of chat.participants) {
                        try {
                            const contact = await client.getContactById(participant.id._serialized);
                            if (contact && !contact.isMe) {
                                addContact(contact, 'group_participant');
                            }
                        } catch (e) {
                            // Skip failed participants
                        }
                    }
                }
            }
        } catch (error) {
            // Skip problematic chats
        }

        // Small delay to avoid overwhelming
        if (processed % 25 === 0) {
            await new Promise(resolve => setTimeout(resolve, 500));
        }
    }

    console.log(`\n✅ Extraction complete!`);
    console.log(`📊 Found ${contacts.size} unique contacts from ${processed} chats`);

    // Export results
    await exportResults();
}

function addContact(contact, source) {
    if (!contact || contact.isMe) return;

    const key = contact.id._serialized;
    const phoneNumber = contact.number || contact.id.user || '';

    // Skip if no valid phone number
    if (!phoneNumber || phoneNumber.length < 8) return;

    const contactData = {
        number: phoneNumber,
        name: contact.name || '',
        pushName: contact.pushname || '',
        isMyContact: contact.isMyContact || false,
        isWAContact: contact.isWAContact || false,
        source: source,
        extractedAt: new Date().toISOString()
    };

    contacts.set(key, contactData);
}

async function exportResults() {
    const contactArray = Array.from(contacts.values());
    
    // Sort by name, then number
    contactArray.sort((a, b) => {
        const nameA = a.name || a.pushName || a.number;
        const nameB = b.name || b.pushName || b.number;
        return nameA.localeCompare(nameB);
    });

    // Export JSON
    fs.writeFileSync('contacts-simple.json', JSON.stringify(contactArray, null, 2));
    
    // Export CSV
    const csvHeader = 'Number,Name,Push Name,Is My Contact,Source,Extracted At\n';
    const csvRows = contactArray.map(c => 
        `"${c.number}","${c.name}","${c.pushName}","${c.isMyContact ? 'Yes' : 'No'}","${c.source}","${c.extractedAt}"`
    ).join('\n');
    fs.writeFileSync('contacts-simple.csv', csvHeader + csvRows);

    console.log(`\n📄 Files created:`);
    console.log(`   • contacts-simple.json (${contactArray.length} contacts)`);
    console.log(`   • contacts-simple.csv (spreadsheet format)`);

    const stats = {
        total: contactArray.length,
        withNames: contactArray.filter(c => c.name).length,
        withPushNames: contactArray.filter(c => c.pushName).length,
        myContacts: contactArray.filter(c => c.isMyContact).length
    };

    console.log(`\n📊 Statistics:`);
    console.log(`   • Total contacts: ${stats.total}`);
    console.log(`   • With names: ${stats.withNames}`);
    console.log(`   • With push names: ${stats.withPushNames}`);
    console.log(`   • Your saved contacts: ${stats.myContacts}`);

    if (contactArray.length > 0) {
        console.log(`\n📋 First 5 contacts:`);
        contactArray.slice(0, 5).forEach((c, i) => {
            const name = c.name || c.pushName || 'No name';
            console.log(`   ${i+1}. ${name} (${c.number})`);
        });
    }

    console.log('\n🎉 Export complete!');
    await client.destroy();
    process.exit(0);
}

// Start the client
console.log('🔄 Initializing WhatsApp Web...');
client.initialize();