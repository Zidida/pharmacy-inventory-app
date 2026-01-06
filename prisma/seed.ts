// prisma/seed.ts (UPDATED VERSION)
import { PrismaClient, UserRole, MedicationType, StockStatus, ExpiryAlertLevel } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
    console.log('🌱 Seeding pharmacy inventory system...')

    // Clear existing data in correct order (respecting foreign key constraints)
    const models = [
        'salesForecast', 'consumptionPattern', 'systemConfig', 'auditLog', 'notification',
        'lowStockAlert', 'expiryAlert', 'stockTakeItem', 'stockTake', 'inventoryLog',
        'purchaseOrderItem', 'purchaseOrder', 'saleItem', 'sale', 'prescriptionItem',
        'prescription', 'customer', 'branchStockLevel', 'medicationBatch', 'medication',
        'supplier', 'user', 'branch', 'pharmacySettings', 'pharmacy',
        'district', 'region', 'country'
    ]

    for (const model of models) {
        try {
            await (prisma as any)[model].deleteMany({})
            console.log(`✅ Cleared ${model}`)
        } catch (error) {
            console.log(`⚠️ Could not clear ${model}:`, (error as Error).message)
        }
    }

    // 1. Create Sierra Leone Country
    const sierraLeone = await prisma.country.create({
        data: {
            name: 'Sierra Leone',
            isoCode: 'SL',
            phoneCode: '+232',
            currency: 'SLL',
            timezone: 'Africa/Freetown',
        }
    })

    // 2. Create Regions one by one
    const regionData = [
        { name: 'Western Area', code: 'W', countryId: sierraLeone.id },
        { name: 'Northern Province', code: 'N', countryId: sierraLeone.id },
        { name: 'Southern Province', code: 'S', countryId: sierraLeone.id },
        { name: 'Eastern Province', code: 'E', countryId: sierraLeone.id },
        { name: 'North West Province', code: 'NW', countryId: sierraLeone.id },
    ]

    const regions = []
    for (const data of regionData) {
        const region = await prisma.region.create({ data })
        regions.push(region)
    }

    const westernArea = regions.find(r => r.code === 'W')!
    const northernProvince = regions.find(r => r.code === 'N')!

    // 3. Create Districts one by one
    const districtData = [
        { name: 'Western Urban', regionId: westernArea.id },
        { name: 'Western Rural', regionId: westernArea.id },
        { name: 'Bombali', regionId: northernProvince.id },
        { name: 'Kambia', regionId: northernProvince.id },
        { name: 'Koinadugu', regionId: northernProvince.id },
    ]

    const districts = []
    for (const data of districtData) {
        const district = await prisma.district.create({ data })
        districts.push(district)
    }

    const westernUrban = districts.find(d => d.name === 'Western Urban')!

    // 4. Create Pharmacy
    const pharmacy = await prisma.pharmacy.create({
        data: {
            name: 'Freetown Central Pharmacy',
            licenseNumber: 'PHARM-SL-2024-001',
            address: '25 Siaka Stevens Street, Freetown',
            city: 'Freetown',
            phone: '+232-76-1234567',
            email: 'info@freetownpharmacy.com',
            ownerName: 'Dr. Mohamed Kamara',
            countryId: sierraLeone.id,
            regionId: westernArea.id,
            districtId: westernUrban.id,
        }
    })

    // 5. Create Pharmacy Settings
    await prisma.pharmacySettings.create({
        data: {
            pharmacyId: pharmacy.id,
            lowStockThreshold: 15,
            expiryAlertDays: 30,
            enableSMSAlerts: true,
            enableEmailAlerts: true,
            autoReorderEnabled: false,
        }
    })

    // 6. Create ALL Users (including ADMIN, OWNER, INVENTORY_MANAGER)
    const hashedPassword = await bcrypt.hash('password123', 12)

    const userData = [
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
            name: 'Dr. Mohamed Kamara',
            email: 'pharmacist@freetownpharmacy.com',
            password: hashedPassword,
            role: UserRole.PHARMACIST,
            phone: '+232-76-1111111',
            licenseNumber: 'PC-SL-001',
            pharmacyId: pharmacy.id,
        },
        {
            name: 'Fatmata Bangura',
            email: 'technician@freetownpharmacy.com',
            password: hashedPassword,
            role: UserRole.TECHNICIAN,
            phone: '+232-77-2222222',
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
    ]

    const users = []
    for (const data of userData) {
        const user = await prisma.user.create({ data })
        users.push(user)
    }

    const pharmacist = users.find(u => u.role === UserRole.PHARMACIST)!
    const admin = users.find(u => u.role === UserRole.ADMIN)!

    // 7. Create Suppliers
    const supplierData = [
        {
            name: 'Sierra Leone Drug Services',
            contactPerson: 'Mr. Alusine Conteh',
            email: 'orders@sldrugs.com',
            phone: '+232-76-3333333',
            address: 'Industrial Estate, Wellington, Freetown',
            specialties: ['Antibiotics', 'Analgesics', 'Chronic Medications'],
            countryId: sierraLeone.id,
            regionId: westernArea.id,
            districtId: westernUrban.id,
            pharmacyId: pharmacy.id,
        }
    ]

    const suppliers = []
    for (const data of supplierData) {
        const supplier = await prisma.supplier.create({ data })
        suppliers.push(supplier)
    }

    const mainSupplier = suppliers[0]

    // 8. Create Medications
    const medicationData = [
        {
            name: 'Amoxicillin 500mg Capsules',
            genericName: 'Amoxicillin',
            brand: 'GSK',
            description: 'Broad-spectrum antibiotic',
            medicationType: MedicationType.PRESCRIPTION,
            category: 'Antibiotics',
            therapeuticClass: 'Penicillin',
            form: 'Capsules',
            strength: '500mg',
            costPrice: 4500,
            sellingPrice: 7500,
            sku: 'AMOX-500-100',
            barcode: '1234567890123',
            minStockLevel: 20,
            maxStockLevel: 200,
            reorderPoint: 25,
            requiresPrescription: true,
            pharmacyId: pharmacy.id,
            supplierId: mainSupplier.id,
        },
        {
            name: 'Paracetamol 500mg Tablets',
            genericName: 'Paracetamol',
            brand: 'Panadol',
            description: 'Pain reliever and fever reducer',
            medicationType: MedicationType.OVER_THE_COUNTER,
            category: 'Analgesics',
            therapeuticClass: 'Analgesic',
            form: 'Tablets',
            strength: '500mg',
            costPrice: 800,
            sellingPrice: 1500,
            sku: 'PARA-500-100',
            barcode: '1234567890124',
            minStockLevel: 50,
            maxStockLevel: 500,
            reorderPoint: 75,
            requiresPrescription: false,
            pharmacyId: pharmacy.id,
            supplierId: mainSupplier.id,
        }
    ]

    const medications = []
    for (const data of medicationData) {
        const medication = await prisma.medication.create({ data })
        medications.push(medication)
    }

    const amoxicillin = medications.find(m => m.sku === 'AMOX-500-100')!
    const paracetamol = medications.find(m => m.sku === 'PARA-500-100')!

    // 9. Create Medication Batches
    const batchData = [
        {
            batchNumber: 'BATCH-AMOX-001',
            medicationId: amoxicillin.id,
            expiryDate: new Date('2025-06-30'),
            manufactureDate: new Date('2024-01-15'),
            quantity: 100,
            currentStock: 45,
            costPrice: 4500,
            sellingPrice: 7500,
            expiryAlert: ExpiryAlertLevel.NORMAL,
            pharmacyId: pharmacy.id,
        },
        {
            batchNumber: 'BATCH-PARA-001',
            medicationId: paracetamol.id,
            expiryDate: new Date('2026-01-20'),
            manufactureDate: new Date('2024-01-10'),
            quantity: 500,
            currentStock: 8, // Low stock
            costPrice: 800,
            sellingPrice: 1500,
            expiryAlert: ExpiryAlertLevel.NORMAL,
            pharmacyId: pharmacy.id,
        }
    ]

    const batches = []
    for (const data of batchData) {
        const batch = await prisma.medicationBatch.create({ data })
        batches.push(batch)
    }

    // 10. Create Customers
    const customerData = [
        {
            customerId: 'PAT-001',
            name: 'John Bangura',
            phone: '+232-76-5555555',
            email: 'john.bangura@email.com',
            address: '12 Wilkinson Road, Freetown',
            dateOfBirth: new Date('1985-03-15'),
            gender: 'MALE',
            allergies: ['Penicillin'],
            chronicConditions: ['Hypertension'],
            medicalNotes: 'Hypertension patient',
            countryId: sierraLeone.id,
            regionId: westernArea.id,
            districtId: westernUrban.id,
            pharmacyId: pharmacy.id,
        }
    ]

    const customers = []
    for (const data of customerData) {
        const customer = await prisma.customer.create({ data })
        customers.push(customer)
    }

    const customer = customers[0]

    // 11. Create Sample Sales
    const sale = await prisma.sale.create({
        data: {
            invoiceNumber: 'INV-2024-001',
            customerId: customer.id,
            subtotal: 16500,
            discount: 0,
            tax: 0,
            totalAmount: 16500,
            amountPaid: 16500,
            paymentMethod: 'CASH',
            saleDate: new Date('2024-01-15'),
            pharmacyId: pharmacy.id,
            soldById: pharmacist.id,
        }
    })

    // Create sale items
    await prisma.saleItem.createMany({
        data: [
            {
                saleId: sale.id,
                medicationId: amoxicillin.id,
                batchId: batches[0].id,
                quantity: 2,
                unitPrice: 7500,
                totalPrice: 15000,
                batchNumber: 'BATCH-AMOX-001',
            },
            {
                saleId: sale.id,
                medicationId: paracetamol.id,
                batchId: batches[1].id,
                quantity: 1,
                unitPrice: 1500,
                totalPrice: 1500,
                batchNumber: 'BATCH-PARA-001',
            }
        ]
    })

    // 12. Create Low Stock Alert
    await prisma.lowStockAlert.create({
        data: {
            medicationId: paracetamol.id,
            currentStock: 8,
            minStockLevel: 50,
            reorderPoint: 75,
            pharmacyId: pharmacy.id,
        }
    })

    console.log('✅ Pharmacy seed data created successfully!')
    console.log('\n📧 Login Credentials:')
    console.log('   Admin: admin@pharmacy.com / password123')
    console.log('   Owner: owner@pharmacy.com / password123')
    console.log('   Pharmacist: pharmacist@freetownpharmacy.com / password123')
    console.log('   Technician: technician@freetownpharmacy.com / password123')
    console.log('   Inventory Manager: inventory@pharmacy.com / password123')
    console.log('\n🏥 Pharmacy:', pharmacy.name)
    console.log('📍 Location:', pharmacy.address)
    console.log('\n💊 Medications:', medications.length)
    console.log('👥 Customers:', customers.length)
    console.log('💰 Sample Sale:', sale.invoiceNumber)
}

main()
    .catch((e) => {
        console.error('❌ Seed failed:', e)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })