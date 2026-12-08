import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding Lifekeeper Document Vault test data...');

  const user = await prisma.user.findFirst({
    where: { email: 'ved22sonani@gmail.com' }
  });

  if (!user) {
    console.error('User not found!');
    return;
  }

  const organizationId = user.organizationId;
  console.log(`Using user: ${user.email} (${user.id}), org: ${organizationId}`);

  // Create Folders
  const folderInsurance = await prisma.folder.upsert({
    where: {
      id: 'folder-insurance-sample'
    },
    update: {},
    create: {
      id: 'folder-insurance-sample',
      name: 'Insurance & Policies',
      description: 'Auto, health, life, and homeowner insurance documents',
      color: '#47634F',
      folderType: 'DOCUMENTS',
      organizationId,
      createdById: user.id
    }
  });

  const folderVital = await prisma.folder.upsert({
    where: {
      id: 'folder-vital-sample'
    },
    update: {},
    create: {
      id: 'folder-vital-sample',
      name: 'Vital & Property Records',
      description: 'Deeds, titles, and identity paperwork',
      color: '#B9785C',
      folderType: 'DOCUMENTS',
      organizationId,
      createdById: user.id
    }
  });

  console.log('✅ Folders created:', folderInsurance.name, folderVital.name);

  // Create Life Asset
  const vehicleAsset = await prisma.lifeAsset.upsert({
    where: { id: 'asset-honda-crv' },
    update: {},
    create: {
      id: 'asset-honda-crv',
      organizationId,
      userId: user.id,
      name: '2024 Honda CR-V Hybrid',
      category: 'PROPERTY_VEHICLE',
      description: 'Primary family vehicle insured with State Farm',
      identifier: 'VIN: 7FARW2H88RE019284',
      estimatedValue: 36500,
      currency: 'USD'
    }
  });

  // Create Documents
  const doc1 = await prisma.document.upsert({
    where: { id: 'doc-statefarm-policy' },
    update: {
      folderId: folderInsurance.id,
      assetId: vehicleAsset.id,
    },
    create: {
      id: 'doc-statefarm-policy',
      organizationId,
      uploadedById: user.id,
      folderId: folderInsurance.id,
      assetId: vehicleAsset.id,
      name: 'StateFarm_Auto_Policy_2026.pdf',
      size: 1420500,
      mimeType: 'application/pdf',
      filePath: `${organizationId}/docs/doc-statefarm-policy.pdf`,
      uploadDate: new Date(),
      lastModified: new Date(),
      documentType: 'INSURANCE',
      securityClassification: 'CONFIDENTIAL',
      workflowStatus: 'APPROVED',
      tags: ['auto', 'statefarm', '2026', 'policy'],
      description: 'Comprehensive auto insurance declaration and policy coverage document for 2024 Honda CR-V with $500 collision deductible.',
      summary: 'Annual personal auto insurance policy issued by State Farm. Coverage includes $250k/$500k bodily injury liability, comprehensive ($250 deductible), and collision ($500 deductible). Renewal date: December 15, 2026.',
      extractedText: 'STATE FARM MUTUAL AUTOMOBILE INSURANCE COMPANY\nPolicy Number: 982-1402-E15-32A\nNamed Insured: Ved Sonani\nEffective: Dec 15, 2025 to Dec 15, 2026\nVehicle: 2024 Honda CR-V Hybrid EX-L\nCoverages and Limits:\n- Bodily Injury Liability: $250,000/$500,000\n- Property Damage: $100,000\n- Comprehensive: $250 Deductible\n- Collision: $500 Deductible\nSix Month Premium: $642.00',
      content: { sections: [{ title: 'Coverage Overview', content: 'Comprehensive policy for 2024 Honda CR-V' }] },
      embeddings: {},
      entities: { entities: [{ type: 'POLICY_NUMBER', text: '982-1402-E15-32A' }] },
      sharing: {},
      revisions: {},
      processing: { status: 'COMPLETED', completedAt: new Date().toISOString() },
      analysis: {}
    }
  });

  const doc2 = await prisma.document.upsert({
    where: { id: 'doc-property-deed' },
    update: {
      folderId: folderVital.id
    },
    create: {
      id: 'doc-property-deed',
      organizationId,
      uploadedById: user.id,
      folderId: folderVital.id,
      name: 'Residential_Property_Deed.pdf',
      size: 2840000,
      mimeType: 'application/pdf',
      filePath: `${organizationId}/docs/doc-property-deed.pdf`,
      uploadDate: new Date(Date.now() - 3600000 * 24 * 3),
      lastModified: new Date(Date.now() - 3600000 * 24 * 3),
      documentType: 'PROPERTY_VEHICLE',
      securityClassification: 'CONFIDENTIAL',
      workflowStatus: 'APPROVED',
      tags: ['home', 'deed', 'title', 'real-estate'],
      description: 'Recorded Warranty Deed and Title Transfer for primary residence.',
      summary: 'Special Warranty Deed conveying residential real estate property to Ved Sonani, recorded in official county records with clear title guarantee.',
      extractedText: 'WARRANTY DEED\nRecorded in Official Public Records of Travis County\nGrantor: Austin Hill Country Properties LLC\nGrantee: Ved Sonani\nLegal Description: Lot 4, Block B, Meadowood Estates, Section 2\nProperty Address: 1408 Willow Creek Trail\nConsideration: Valuable sum paid in hand.',
      content: {},
      embeddings: {},
      entities: {},
      sharing: {},
      revisions: {},
      processing: { status: 'COMPLETED', completedAt: new Date().toISOString() },
      analysis: {}
    }
  });

  const doc3 = await prisma.document.upsert({
    where: { id: 'doc-lab-report' },
    update: {},
    create: {
      id: 'doc-lab-report',
      organizationId,
      uploadedById: user.id,
      name: 'LabCorp_Comprehensive_Metabolic_Report.png',
      size: 845200,
      mimeType: 'image/png',
      filePath: `${organizationId}/docs/doc-lab-report.png`,
      uploadDate: new Date(Date.now() - 3600000 * 24 * 7),
      lastModified: new Date(Date.now() - 3600000 * 24 * 7),
      documentType: 'HEALTH_MEDICAL',
      securityClassification: 'CONFIDENTIAL',
      workflowStatus: 'APPROVED',
      tags: ['health', 'labs', 'annual-checkup', '2026'],
      description: 'Annual comprehensive metabolic panel (CMP) and lipid panel lab results from LabCorp.',
      summary: 'Complete metabolic panel: Fasting Glucose 91 mg/dL (Normal), Total Cholesterol 174 mg/dL (Desirable), eGFR >90 mL/min (Normal). All markers within healthy reference ranges.',
      extractedText: 'LABCORP CLINICAL DIAGNOSTICS\nPatient: Ved Sonani | DOB: 1996-04-12\nSpecimen Collected: 2026-10-14 08:30 AM\nCOMPREHENSIVE METABOLIC PANEL:\n- Glucose: 91 mg/dL (Ref: 70-99)\n- BUN: 14 mg/dL (Ref: 7-20)\n- Creatinine: 0.95 mg/dL (Ref: 0.70-1.30)\n- eGFR: >90 mL/min/1.73m2\n- Sodium: 140 mmol/L (Ref: 135-145)\n- Potassium: 4.2 mmol/L (Ref: 3.5-5.1)\nStatus: FINAL REPORT',
      content: {},
      embeddings: {},
      entities: {},
      sharing: {},
      revisions: {},
      processing: { status: 'COMPLETED', completedAt: new Date().toISOString() },
      analysis: {}
    }
  });

  const doc4 = await prisma.document.upsert({
    where: { id: 'doc-macbook-applecare' },
    update: {},
    create: {
      id: 'doc-macbook-applecare',
      organizationId,
      uploadedById: user.id,
      name: 'MacBook_Pro_M3_AppleCare_Receipt.pdf',
      size: 450100,
      mimeType: 'application/pdf',
      filePath: `${organizationId}/docs/doc-macbook-applecare.pdf`,
      uploadDate: new Date(Date.now() - 3600000 * 24 * 14),
      lastModified: new Date(Date.now() - 3600000 * 24 * 14),
      documentType: 'RECEIPTS_WARRANTIES',
      securityClassification: 'PUBLIC',
      workflowStatus: 'DRAFT',
      tags: ['apple', 'warranty', 'applecare', 'receipt'],
      description: 'Purchase receipt and 3-year AppleCare+ proof of coverage for 16-inch MacBook Pro.',
      summary: 'Apple Store purchase receipt for MacBook Pro 16" M3 Max with AppleCare+ active through November 2027. Serial number registered for accidental damage coverage.',
      extractedText: 'APPLE STORE RETAIL INVOICE\nOrder Number: W918239014\nItem: 16-inch MacBook Pro - Space Black\nSerial: C02X89A1MD6R\nAppleCare+ Protection Plan (3 Years Prepaid)\nCoverage End Date: November 24, 2027\nTotal: $3,499.00 USD (Paid via Visa ...4821)',
      content: {},
      embeddings: {},
      entities: {},
      sharing: {},
      revisions: {},
      processing: { status: 'COMPLETED', completedAt: new Date().toISOString() },
      analysis: {}
    }
  });

  // Create Life Reminder linked to doc1
  await prisma.lifeReminder.upsert({
    where: { id: 'reminder-statefarm-renewal' },
    update: {},
    create: {
      id: 'reminder-statefarm-renewal',
      organizationId,
      userId: user.id,
      documentId: doc1.id,
      assetId: vehicleAsset.id,
      title: 'StateFarm Auto Insurance Renewal & Payment',
      description: 'Semi-annual auto insurance premium payment of $642 due for 2024 Honda CR-V.',
      category: 'PERSONAL',
      dueDate: new Date(Date.now() + 3600000 * 24 * 28),
      status: 'UPCOMING',
      priority: 'HIGH',
      isRecurring: true,
      recurrenceRule: 'EVERY_6_MONTHS'
    }
  });

  console.log('✅ Documents seeded successfully:');
  console.log(`- ${doc1.name} (${doc1.documentType})`);
  console.log(`- ${doc2.name} (${doc2.documentType})`);
  console.log(`- ${doc3.name} (${doc3.documentType})`);
  console.log(`- ${doc4.name} (${doc4.documentType})`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
