// prisma/add-missing-users.ts
import { PrismaClient, UserRole } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
    console.log('➕ Adding missing users to existing database...')

    // Find the first pharmacy (assuming you have one)
    const pharmacy = await prisma.pharmacy.findFirst()

    if (!pharmacy) {
        console.error('❌ No pharmacy found. Please run the full seed first.')
        return
    }

    const hashedPassword = await bcrypt.hash('password123', 12)

    // Check which users already exist
    const existingUsers = await prisma.user.findMany({
        select: { email: true, role: true }
    })

    const existingEmails = existingUsers.map(u => u.email)
    const existingRoles = existingUsers.map(u => u.role)

    console.log('📋 Existing users:', existingUsers.map(u => `${u.email} (${u.role})`))

    // Users to add (only if they don't exist)
    const usersToAdd = [
        {
            name: 'System Administrator',
            email: 'admin@pharmacy.com',
            password: hashedPassword,
            role: UserRole.ADMIN,
            phone: '+232-76-9999999',
            pharmacyId: pharmacy.id,
        },
        {
            name: 'Pharmacy Owner',
            email: 'owner@pharmacy.com',
            password: hashedPassword,
            role: UserRole.OWNER,
            phone: '+232-76-8888888',
            pharmacyId: pharmacy.id,
        },
        {
            name: 'Inventory Manager',
            email: 'inventory@pharmacy.com',
            password: hashedPassword,
            role: UserRole.INVENTORY_MANAGER,
            phone: '+232-76-7777777',
            pharmacyId: pharmacy.id,
        }
    ].filter(user => !existingEmails.includes(user.email))

    if (usersToAdd.length === 0) {
        console.log('✅ All users already exist!')
        return
    }

    // Add missing users
    console.log(`📝 Adding ${usersToAdd.length} missing users...`)

    for (const userData of usersToAdd) {
        const user = await prisma.user.create({
            data: userData
        })
        console.log(`✅ Added ${user.email} (${user.role})`)
    }

    console.log('\n🎉 All users added successfully!')
    console.log('\n📧 Complete Login Credentials:')
    console.log('   Admin: admin@pharmacy.com / password123')
    console.log('   Owner: owner@pharmacy.com / password123')
    console.log('   Pharmacist: pharmacist@freetownpharmacy.com / password123')
    console.log('   Technician: technician@freetownpharmacy.com / password123')
    console.log('   Inventory Manager: inventory@pharmacy.com / password123')
}

main()
    .catch((e) => {
        console.error('❌ Error adding users:', e)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })