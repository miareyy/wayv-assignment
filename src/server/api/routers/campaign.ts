import { z } from "zod";
import { createTRPCRouter, publicProcedure } from "~/server/api/trpc";
import { generateAiBrief } from "~/server/services/ai";

function calculateScore(creator: any, campaign: any) {
    const matchingNiches = creator.niches.filter((niche: string) => campaign.niches.includes(niche));
    const nicheMatch = campaign.niches.length > 0
        ? (matchingNiches.length / campaign.niches.length) * 25
        : 25;

    const countryScore = creator.audience?.topCountries?.includes(campaign.targetCountry) ? 10 : 0;

    let genderScore = 0;
    if (campaign.targetGender === "all") {
        genderScore = 5;
    } else {
        const genderRatio = creator.audience?.genderSplit?.[campaign.targetGender] || 0;
        genderScore = genderRatio * 5;
    }

    const ageScore = creator.audience?.topAgeRange === campaign.targetAgeRange ? 5 : 0;
    const audienceCountryMatch = countryScore + genderScore + ageScore;

    const engagementWeight = Math.min(1, creator.engagementRate / 0.10) * 15;
    const watchTime = Math.min(1, creator.avgWatchTime / campaign.minAvgWatchTime) * 10;

    const { minFollowers, maxFollowers } = campaign.budgetRange as { minFollowers: number, maxFollowers: number };
    let followerRangeFit = 0;

    if (creator.followers >= minFollowers && creator.followers <= maxFollowers) {
        followerRangeFit = 15;
    } else if (creator.followers < minFollowers) {
        followerRangeFit = 15 * (creator.followers / minFollowers);
    } else {
        followerRangeFit = 15 * (maxFollowers / creator.followers);
    }

    const hookMatch = campaign.preferredHookTypes?.includes(creator.primaryHookType) ? 15 : 0;

    let penaltyCount = 0;
    const safetyFlags = (creator.brandSafetyFlags || []).map((f: string) => f.toLowerCase());
    const badWords = (campaign.doNotUseWords || []).map((w: string) => w.toLowerCase());
    const penaltyReasons: string[] = [];

    for (const flag of safetyFlags) {
        for (const badWord of badWords) {
            if (flag.includes(badWord) || badWord.includes(flag)) {
                penaltyCount++;
                penaltyReasons.push(`Flagged keyword matched: '${badWord}'`);
            }
        }
    }
    const brandSafetyPenalty = penaltyCount * -20;

    let totalRawScore = nicheMatch + audienceCountryMatch + engagementWeight + watchTime + followerRangeFit + hookMatch + brandSafetyPenalty;
    const totalScore = Math.max(0, Math.min(100, Math.round(totalRawScore)));

    return {
        totalScore,
        scoreBreakdown: {
            nicheMatch: Number(nicheMatch.toFixed(1)),
            audienceCountryMatch: Number(audienceCountryMatch.toFixed(1)),
            engagementWeight: Number(engagementWeight.toFixed(1)),
            watchTime: Number(watchTime.toFixed(1)),
            followerRangeFit: Number(followerRangeFit.toFixed(1)),
            hookMatch: Number(hookMatch.toFixed(1)),
            brandSafetyPenalty: Number(brandSafetyPenalty.toFixed(1)),
            penaltyReasons
        }
    };
}

export const campaignRouter = createTRPCRouter({
    getAllBase: publicProcedure.query(async ({ ctx }) => {
        return ctx.db.campaign.findMany({
            orderBy: { brand: 'asc' },
        });
    }),

    getMatchedCreators: publicProcedure
        .input(z.object({ campaignId: z.string() }))
        .query(async ({ ctx, input }) => {
            const campaign = await ctx.db.campaign.findUnique({
                where: { id: input.campaignId },
            });

            if (!campaign) {
                throw new Error("Error -> Campaign not found");
            }

            const allCreators = await ctx.db.creator.findMany();

            const scoredCreators = allCreators.map((creator) => {
                const { totalScore, scoreBreakdown } = calculateScore(creator, campaign);
                return {
                    ...creator,
                    totalScore,
                    scoreBreakdown
                };
            });

            const sorted = scoredCreators.sort((a, b) => b.totalScore - a.totalScore);
            return sorted.slice(0, 20);
        }),

    generateBrief: publicProcedure
        .input(z.object({
            campaignId: z.string(),
            creatorId: z.string(),
            provider: z.enum(['codefast', 'openai']).default('codefast'),
            force: z.boolean().optional().default(false),
        }))
        .mutation(async ({ ctx, input }) => {
            const existingBrief = await ctx.db.aiBrief.findUnique({
                where: {
                    campaignId_creatorId: {
                        campaignId: input.campaignId,
                        creatorId: input.creatorId
                    }
                }
            });

            if (!input.force && existingBrief) {
                return {
                    ...existingBrief,
                    _metadata: { isCached: true, attempts: 0, rawJson: null }
                };
            }

            const campaign = await ctx.db.campaign.findUnique({ where: { id: input.campaignId } });
            const creator = await ctx.db.creator.findUnique({ where: { id: input.creatorId } });

            if (!campaign || !creator) throw new Error("Error -> Campaign or Creator not found");

            const aiResult = await generateAiBrief(campaign, creator, input.provider);

            const newBrief = await ctx.db.aiBrief.upsert({
                where: {
                    campaignId_creatorId: {
                        campaignId: campaign.id,
                        creatorId: creator.id
                    }
                },
                update: {
                    outreachMessage: aiResult.json.outreachMessage,
                    contentIdeas: aiResult.json.contentIdeas,
                    hooks: aiResult.json.hooks
                },
                create: {
                    campaignId: campaign.id,
                    creatorId: creator.id,
                    outreachMessage: aiResult.json.outreachMessage,
                    contentIdeas: aiResult.json.contentIdeas,
                    hooks: aiResult.json.hooks
                }
            });

            return {
                ...newBrief,
                _metadata: { isCached: false, attempts: aiResult.attempts, rawJson: aiResult.rawString }
            };
        }),
});
