import { PrismaClient } from '../generated/prisma/index.js';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

async function main() {
    try {
        try {
            await prisma.aiBrief.deleteMany({});
            await prisma.creator.deleteMany({});
            await prisma.campaign.deleteMany({});
            console.log('cleaned');
        } catch {
            console.log('tables not found, skipping cleanup');
        }

        const campaignsPath = path.join(process.cwd(), 'prisma', 'data', 'campaigns.json');
        if (fs.existsSync(campaignsPath)) {
            const campaignsData = JSON.parse(fs.readFileSync(campaignsPath, 'utf-8'));

            for (const campaign of campaignsData) {
                await prisma.campaign.create({
                    data: {
                        originalId: campaign.id,
                        brand: campaign.brand,
                        objective: campaign.objective,
                        targetCountry: campaign.targetCountry,
                        targetGender: campaign.targetGender,
                        targetAgeRange: campaign.targetAgeRange,
                        niches: campaign.niches,
                        budgetRange: campaign.budgetRange,
                        minAvgWatchTime: campaign.minAvgWatchTime,
                        preferredHookTypes: campaign.preferredHookTypes,
                        tone: campaign.tone,
                        doNotUseWords: campaign.doNotUseWords || [],
                    }
                });
            }
            console.log(`seeded ${campaignsData.length} campaigns`);
        } else {
            console.warn('campaigns.json not found');
        }

        const creatorsPath = path.join(process.cwd(), 'prisma', 'data', 'creators.json');
        if (fs.existsSync(creatorsPath)) {
            const creatorsData = JSON.parse(fs.readFileSync(creatorsPath, 'utf-8'));

            for (const creator of creatorsData) {
                await prisma.creator.create({
                    data: {
                        originalId: creator.id,
                        username: creator.username,
                        niches: creator.niches,
                        followers: creator.followers,
                        engagementRate: creator.engagementRate,
                        avgWatchTime: creator.avgWatchTime,
                        audience: creator.audience || {},
                        primaryHookType: creator.primaryHookType,
                        contentStyle: creator.contentStyle,
                        brandSafetyFlags: creator.brandSafetyFlags || [],
                        country: typeof creator.audience?.topCountries?.[0] === 'string' ? creator.audience.topCountries[0] : 'Unknown',
                        lastPosts: creator.recentHooks || [],
                    }
                });
            }
            console.log(`seeded ${creatorsData.length} creators`);
        } else {
            console.warn('creators.json not found');
        }

        console.log('done');
    } catch (error) {
        console.error('error during seeding');
        console.error(error);
    } finally {
        await prisma.$disconnect();
    }
}

main();
