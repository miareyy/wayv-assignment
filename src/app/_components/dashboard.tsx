"use client";

import { useState, useEffect } from "react";
import { api } from "~/trpc/react";

export function Dashboard() {
    const getCreatorInsight = (breakdown: any) => {
        if (breakdown.brandSafetyPenalty < 0) {
            return { text: "Flagged: Safety", color: "text-red-400", icon: "warning" };
        }

        const scores = [
            { name: "Niche", val: breakdown.nicheMatch, max: 25 },
            { name: "Audience", val: breakdown.audienceCountryMatch, max: 20 },
            { name: "Engagement", val: breakdown.engagementWeight, max: 15 },
            { name: "Watch Time", val: breakdown.watchTime, max: 10 },
            { name: "Follower Fit", val: breakdown.followerRangeFit, max: 15 },
            { name: "Hook", val: breakdown.hookMatch, max: 15 }
        ];

        const sorted = scores.sort((a, b) => (b.val / b.max) - (a.val / a.max));
        const best = sorted[0];

        if (!best || best.val === 0) return { text: "No strong matches", color: "text-text-muted", icon: "info" };

        return { text: `Top Match: ${best.name}`, color: "text-emerald-400", icon: "trending_up" };
    };
    const [selectedCampaignId, setSelectedCampaignId] = useState<string>("");
    const [selectedCreatorId, setSelectedCreatorId] = useState<string>("");
    const [currentPage, setCurrentPage] = useState<number>(1);
    const [isDark, setIsDark] = useState<boolean>(true);
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [sortBy, setSortBy] = useState<'score' | 'followers' | 'engagement'>('score');
    const [aiTab, setAiTab] = useState<'strategy' | 'json'>('strategy');
    const [isFilterModalOpen, setIsFilterModalOpen] = useState<boolean>(false);
    const PROVIDERS = {
        codefast: { label: 'CodeFast' },
        openai: { label: 'OpenAI' },
    } as const;
    type Provider = keyof typeof PROVIDERS;

    const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
    const [provider, setProvider] = useState<Provider>('codefast');
    const [providerDraft, setProviderDraft] = useState<Provider>('codefast');

    useEffect(() => {
        const saved = (localStorage.getItem("wayv_provider") ?? 'codefast') as Provider;
        setProvider(saved);
        setProviderDraft(saved);
    }, []);

    useEffect(() => {
        const root = document.documentElement;
        if (isDark) {
            root.classList.add('dark');
        } else {
            root.classList.remove('dark');
        }
    }, [isDark]);

    const { data: campaigns, isLoading: isLoadingCampaigns } = api.campaign.getAllBase.useQuery();

    const {
        data: matchedCreators,
        isLoading: isLoadingCreators,
        refetch: runMatching,
        isFetching: isFetchingCreators
    } = api.campaign.getMatchedCreators.useQuery(
        { campaignId: selectedCampaignId },
        { enabled: false }
    );

    const {
        mutate: generateBrief,
        data: currentBrief,
        isPending: isGeneratingBrief,
        error: briefError,
    } = api.campaign.generateBrief.useMutation();



    const selectedCampaign = campaigns?.find((c: any) => c.id === selectedCampaignId);

    const filteredCreators = matchedCreators?.filter((creator: any) => {
        if (!searchQuery) return true;
        const query = searchQuery.toLowerCase();
        return creator.username.toLowerCase().includes(query) ||
            creator.niches.some((n: string) => n.toLowerCase().includes(query));
    });

    const sortedCreators = [...(filteredCreators || [])].sort((a, b) => {
        let valA = 0;
        let valB = 0;
        if (sortBy === 'score') {
            valA = a.totalScore;
            valB = b.totalScore;
        } else if (sortBy === 'followers') {
            valA = a.followers;
            valB = b.followers;
        } else if (sortBy === 'engagement') {
            valA = a.engagementRate;
            valB = b.engagementRate;
        }
        return valB - valA;
    });

    const itemsPerPage = 10;
    const totalPages = sortedCreators ? Math.ceil(sortedCreators.length / itemsPerPage) : 0;
    const displayedCreators = sortedCreators?.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);



    const handleCreatorClick = (creatorId: string) => {
        setSelectedCreatorId(creatorId);
        if (selectedCampaignId) {
            generateBrief({
                campaignId: selectedCampaignId,
                creatorId,
                provider: provider,
            });
        }
    };

    return (
        <div className="bg-background-base text-text-main antialiased h-screen flex flex-col overflow-hidden">

            {isSettingsOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={() => setIsSettingsOpen(false)}>
                    <div className="bg-[#0c0c0e] border border-border-subtle rounded-xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between px-5 py-4 border-b border-border-subtle">
                            <div className="flex items-center gap-2">
                                <span className="material-symbols-outlined text-primary text-[20px]">api</span>
                                <h2 className="text-white font-semibold text-sm">AI Provider</h2>
                            </div>
                            <button onClick={() => setIsSettingsOpen(false)} className="text-text-dim hover:text-white transition-colors">
                                <span className="material-symbols-outlined text-[20px]">close</span>
                            </button>
                        </div>
                        <div className="p-5 space-y-4">
                            <p className="text-xs text-text-muted">API credentials are configured via server <code className="bg-background-elevated px-1 py-0.5 rounded text-text-dim">.env</code>. Select which provider to use.</p>
                            <div className="grid grid-cols-2 gap-2">
                                {(Object.keys(PROVIDERS) as Provider[]).map(p => (
                                    <button
                                        key={p}
                                        onClick={() => setProviderDraft(p)}
                                        className={`flex items-center gap-2 px-3 py-3 rounded-lg border text-sm font-medium transition-all ${providerDraft === p
                                            ? 'bg-primary/15 border-primary/40 text-white'
                                            : 'bg-background-surface border-border-subtle text-text-muted hover:text-white hover:border-border-light'
                                            }`}
                                    >
                                        {PROVIDERS[p].label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="flex items-center justify-between px-5 py-4 border-t border-border-subtle">
                            <button
                                onClick={() => {
                                    localStorage.removeItem("wayv_provider");
                                    setProvider('codefast');
                                    setProviderDraft('codefast');
                                }}
                                className="text-xs text-text-muted hover:text-red-400 transition-colors"
                            >
                                Reset
                            </button>
                            <button
                                onClick={() => {
                                    localStorage.setItem("wayv_provider", providerDraft);
                                    setProvider(providerDraft);
                                    setIsSettingsOpen(false);
                                }}
                                className="flex items-center gap-2 bg-primary hover:bg-primary-hover text-white text-sm font-medium py-2 px-4 rounded-[10px] transition-all"
                            >
                                <span className="material-symbols-outlined text-[16px]">save</span>
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <header className="flex items-center justify-between whitespace-nowrap border-b border-border-subtle bg-background-base px-6 py-3 shrink-0 z-20">
                <div className="flex items-center gap-8">
                    <div className="flex items-center gap-3 text-white">
                        <h2 className="text-white text-lg font-semibold tracking-tight">Wayv Match</h2>
                    </div>
                    <div className="hidden md:flex items-center gap-6">
                        <nav className="flex gap-6 text-sm font-medium text-text-muted">
                            <a className="text-white relative after:absolute after:-bottom-[19px] after:left-0 after:w-full after:h-[1px] after:bg-primary px-1" href="#">Campaigns</a>
                        </nav>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => {
                            setProviderDraft(provider);
                            setIsSettingsOpen(true);
                        }}
                        className="w-8 h-8 rounded-full bg-background-elevated flex items-center justify-center border border-border-subtle hover:border-text-muted transition-colors cursor-pointer"
                        title="API Settings"
                    >
                        <span className="material-symbols-outlined text-text-dim text-[18px]">settings</span>
                    </button>
                    <div className="w-8 h-8 rounded-full bg-background-elevated flex items-center justify-center border border-border-subtle hover:border-text-muted transition-colors cursor-pointer" title="User avatar">
                        <span className="material-symbols-outlined text-text-dim text-[18px]">person</span>
                    </div>
                </div>
            </header>

            <main className="flex-1 overflow-hidden grid grid-cols-12 h-full bg-background-base">
                <aside className="col-span-12 md:col-span-3 lg:col-span-2 bg-background-base border-r border-border-subtle flex flex-col h-full">
                    <div className="px-5 pt-6 pb-4">
                        <label htmlFor="campaign-select" className="block text-[10px] font-medium text-text-dim uppercase tracking-widest mb-2">Campaign</label>
                        <div className="relative">
                            <select
                                id="campaign-select"
                                name="campaign-select"
                                className="minimal-select block w-full pl-0 pr-8 py-1.5 text-sm bg-transparent border-0 border-b border-border-subtle focus:ring-0 focus:border-white text-white font-medium cursor-pointer transition-colors"
                                value={selectedCampaignId}
                                onChange={(e) => {
                                    setSelectedCampaignId(e.target.value);
                                    setSelectedCreatorId("");
                                }}
                            >
                                <option value="" disabled className="bg-background-surface">Select a campaign</option>
                                {campaigns?.map(c => (
                                    <option key={c.id} value={c.id} className="bg-background-surface">{c.brand} - {c.objective}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto thin-scroll px-5 py-2 space-y-8">
                        {selectedCampaign ? (
                            <>
                                <div>
                                    <div className="flex items-center justify-between mb-3 border-b border-border-subtle pb-1">
                                        <h3 className="text-xs font-medium text-text-muted uppercase tracking-wider">Targeting</h3>
                                    </div>
                                    <ul className="space-y-4">
                                        <li className="flex justify-between items-center group">
                                            <span className="text-xs text-text-muted flex items-center gap-2 group-hover:text-white transition-colors">
                                                <span className="material-symbols-outlined icon-micro opacity-70">public</span> Location
                                            </span>
                                            <span className="text-sm text-white">{selectedCampaign.targetCountry}</span>
                                        </li>
                                        <li className="flex justify-between items-center group">
                                            <span className="text-xs text-text-muted flex items-center gap-2 group-hover:text-white transition-colors">
                                                <span className="material-symbols-outlined icon-micro opacity-70">wc</span> Demographics
                                            </span>
                                            <span className="text-sm text-white">{selectedCampaign.targetGender}, {selectedCampaign.targetAgeRange}</span>
                                        </li>
                                        <li className="flex justify-between items-center group">
                                            <span className="text-xs text-text-muted flex items-center gap-2 group-hover:text-white transition-colors">
                                                <span className="material-symbols-outlined icon-micro opacity-70">interests</span> Interests
                                            </span>
                                            <span className="text-sm text-white truncate max-w-[100px] text-right" title={selectedCampaign.niches.join(", ")}>
                                                {selectedCampaign.niches.join(", ")}
                                            </span>
                                        </li>
                                    </ul>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-3 border-b border-border-subtle pb-1">
                                        <h3 className="text-xs font-medium text-text-muted uppercase tracking-wider">Safety</h3>
                                    </div>
                                    <ul className="space-y-3">
                                        <li className="flex justify-between items-center group">
                                            <span className="text-xs text-text-muted group-hover:text-white transition-colors">Brand Safe</span>
                                            <span className="text-emerald-500 flex items-center gap-1.5 text-xs font-medium bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                                                <span className="material-symbols-outlined text-[10px]">check</span> Verified
                                            </span>
                                        </li>
                                        {selectedCampaign.doNotUseWords.length > 0 && (
                                            <>
                                                <li className="flex justify-between items-center group">
                                                    <span className="text-xs text-text-muted group-hover:text-white transition-colors">Exclusions</span>
                                                    <span className="text-white text-xs font-normal">{selectedCampaign.doNotUseWords.length} Active</span>
                                                </li>
                                                <li className="pl-2 border-l border-border-subtle ml-1">
                                                    <p className="text-[10px] text-text-dim leading-relaxed">
                                                        {selectedCampaign.doNotUseWords.join(", ")}
                                                    </p>
                                                </li>
                                            </>
                                        )}
                                    </ul>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-3 border-b border-border-subtle pb-1">
                                        <h3 className="text-xs font-medium text-text-muted uppercase tracking-wider">Performance Goal</h3>
                                    </div>
                                    <div className="space-y-4 pt-1">
                                        <div className="group">
                                            <div className="flex justify-between text-[11px] text-text-muted mb-1.5 group-hover:text-white transition-colors">
                                                <span>Target ROI Matches</span>
                                                <span className="font-mono">{"> "}75%</span>
                                            </div>
                                            <div className="h-[2px] w-full bg-border-subtle rounded-full overflow-hidden">
                                                <div className="h-full bg-primary w-[75%]"></div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="text-sm text-text-dim text-center py-10 px-2">
                                Select a campaign to view details.
                            </div>
                        )}
                    </div>

                    <div className="p-5 border-t border-border-subtle bg-background-base mt-auto">
                        <button
                            onClick={() => {
                                if (selectedCampaignId) {
                                    runMatching();
                                    setSelectedCreatorId("");
                                    setCurrentPage(1);
                                    setSearchQuery("");
                                    setSortBy("score");
                                }
                            }}
                            disabled={!selectedCampaignId || isFetchingCreators}
                            className="w-full flex items-center justify-center gap-2 bg-primary hover:bg-primary-hover text-white text-sm font-medium py-2.5 px-4 rounded-[12px] transition-all duration-200 disabled:opacity-50"
                        >
                            {isFetchingCreators ? "Finding Matches" : "Run Matching"}
                        </button>
                    </div>
                </aside>

                <section className="col-span-12 md:col-span-9 lg:col-span-6 flex flex-col border-r border-border-subtle bg-background-base h-full overflow-hidden">
                    <div className="px-6 py-4 border-b border-border-subtle shrink-0 flex flex-col gap-4">
                        <div className="flex items-center">
                            <h1 className="text-lg font-semibold text-white">
                                Top Creators
                            </h1>
                        </div>

                        <div className="flex flex-col gap-2 relative">
                            <div className="relative w-full group">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-text-dim group-focus-within:text-text-muted transition-colors">
                                    <span className="material-symbols-outlined icon-thin">search</span>
                                </div>
                                <input
                                    id="search-creators"
                                    name="search-creators"
                                    className="block w-full pl-10 pr-3 py-2 text-sm bg-background-surface border border-border-subtle rounded-md leading-5 placeholder-text-dim text-white focus:outline-none focus:border-border-light focus:ring-1 focus:ring-border-light transition-all"
                                    placeholder="Search creators by username or niche..."
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => {
                                        setSearchQuery(e.target.value);
                                        setCurrentPage(1);
                                    }}
                                />
                            </div>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto thin-scroll">
                        <div className="grid grid-cols-12 gap-4 px-6 py-3 bg-background-base/95 backdrop-blur border-b border-border-subtle text-[10px] font-semibold text-text-dim uppercase tracking-wider sticky top-0 z-10">
                            <div className="col-span-5">Creator Profile</div>
                            <div className="col-span-3 text-right">Reach</div>
                            <div className="col-span-2 text-right">Eng.</div>
                            <div className="col-span-2 text-right">Match</div>
                        </div>

                        {!matchedCreators && !isFetchingCreators && (
                            <div className="text-center py-20 text-text-dim text-sm">
                                Run matching to view top creators.
                            </div>
                        )}

                        {isFetchingCreators && (
                            <div className="text-center py-20 text-text-dim text-sm flex flex-col items-center gap-2">
                                <span className="material-symbols-outlined animate-spin text-3xl text-primary font-thin">progress_activity</span>
                                Loading algorithm results...
                            </div>
                        )}

                        {displayedCreators?.map(creator => (
                            <div key={creator.id} className="border-b border-border-subtle hover:bg-background-surface/30 transition-colors group">
                                <div
                                    className={`grid grid-cols-12 gap-4 px-6 py-4 items-center cursor-pointer ${selectedCreatorId === creator.id ? 'bg-background-surface/50' : ''}`}
                                    onClick={() => handleCreatorClick(creator.id)}
                                >
                                    <div className="col-span-5 flex items-center gap-3">
                                        <div className="w-9 h-9 rounded-full bg-background-elevated border border-border-subtle flex items-center justify-center text-text-dim uppercase font-bold text-[10px] shrink-0">
                                            {creator.username.substring(0, 2)}
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-medium text-white">{creator.username}</h4>
                                            <div className="flex flex-col mt-0.5 gap-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs text-text-muted truncate">@{creator.username}</span>
                                                    <span className="text-[10px] bg-background-elevated text-text-muted px-1.5 py-px rounded border border-border-subtle truncate max-w-[80px]">
                                                        {creator.niches[0] || 'General'}
                                                    </span>
                                                </div>
                                                {creator.scoreBreakdown && (
                                                    <div className={`flex items-center gap-1 text-[10px] font-medium ${getCreatorInsight(creator.scoreBreakdown).color} bg-background-elevated w-fit px-1.5 py-0.5 rounded border border-border-subtle/50`}>
                                                        <span className="material-symbols-outlined text-[10px]">{getCreatorInsight(creator.scoreBreakdown).icon}</span>
                                                        {getCreatorInsight(creator.scoreBreakdown).text}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="col-span-3 text-right">
                                        <span className="text-sm font-medium text-white">{(creator.followers / 1000).toFixed(1)}k</span>
                                        <span className="block text-[10px] text-text-dim">Followers</span>
                                    </div>
                                    <div className="col-span-2 text-right">
                                        <span className="text-sm font-medium text-emerald-500">{(creator.engagementRate * 100).toFixed(1)}%</span>
                                    </div>
                                    <div className="col-span-2 text-right">
                                        <div className={`inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs font-semibold border ${creator.totalScore > 80 ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' : 'bg-background-elevated text-text-muted border-border-subtle'}`}>
                                            {creator.totalScore}%
                                        </div>
                                    </div>
                                </div>

                                {selectedCreatorId === creator.id && (
                                    <div className="bg-[#050505] border-t border-border-subtle px-6 py-5 cursor-default" onClick={e => e.stopPropagation()}>
                                        <div className="flex items-center gap-2 mb-4">
                                            <span className="material-symbols-outlined text-[16px] text-primary icon-thin">auto_awesome</span>
                                            <h5 className="text-[10px] font-bold text-text-dim uppercase tracking-wide">Score Breakdown</h5>
                                        </div>

                                        <div className="grid grid-cols-1 gap-5">
                                            <div className="grid grid-cols-12 gap-4 items-start">
                                                <div className="col-span-3 pt-0.5">
                                                    <span className="text-xs font-medium text-white block">Niche Match</span>
                                                    <span className="text-[10px] text-text-dim block mt-0.5">Weighted metric</span>
                                                </div>
                                                <div className="col-span-3 flex items-center gap-3 pt-1">
                                                    <div className="h-1 w-full bg-background-elevated rounded-full overflow-hidden">
                                                        <div className="h-full bg-primary shadow-[0_0_8px_rgba(99,102,241,0.5)] transition-all" style={{ width: `${(creator.scoreBreakdown.nicheMatch / 25) * 100}%` }}></div>
                                                    </div>
                                                    <span className="text-xs font-mono text-white">{creator.scoreBreakdown.nicheMatch}</span>
                                                </div>
                                                <div className="col-span-6 border-l border-border-subtle pl-4">
                                                    <p className="text-xs text-text-muted">Algorithm assessed overlap between creator's established category and brand's campaign niche mapping.</p>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-12 gap-4 items-start">
                                                <div className="col-span-3 pt-0.5">
                                                    <span className="text-xs font-medium text-white block">Audience Alignment</span>
                                                </div>
                                                <div className="col-span-3 flex items-center gap-3 pt-1">
                                                    <div className="h-1 w-full bg-background-elevated rounded-full overflow-hidden">
                                                        <div className="h-full bg-primary shadow-[0_0_8px_rgba(99,102,241,0.5)] transition-all" style={{ width: `${(creator.scoreBreakdown.audienceCountryMatch / 20) * 100}%` }}></div>
                                                    </div>
                                                    <span className="text-xs font-mono text-white">{creator.scoreBreakdown.audienceCountryMatch}</span>
                                                </div>
                                                <div className="col-span-6 border-l border-border-subtle pl-4">
                                                    <p className="text-xs text-text-muted">Follower demographic proxy score matches targeted country distributions.</p>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-12 gap-4 items-start">
                                                <div className="col-span-3 pt-0.5">
                                                    <span className="text-xs font-medium text-white block">Engagement</span>
                                                </div>
                                                <div className="col-span-3 flex items-center gap-3 pt-1">
                                                    <div className="h-1 w-full bg-background-elevated rounded-full overflow-hidden">
                                                        <div className="h-full bg-primary shadow-[0_0_8px_rgba(99,102,241,0.5)] transition-all" style={{ width: `${(creator.scoreBreakdown.engagementWeight / 15) * 100}%` }}></div>
                                                    </div>
                                                    <span className="text-xs font-mono text-white">{creator.scoreBreakdown.engagementWeight}</span>
                                                </div>
                                                <div className="col-span-6 border-l border-border-subtle pl-4">
                                                    <p className="text-xs text-text-muted">Comments show strong sentiment positive ratio than category scaling average.</p>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-12 gap-4 items-start">
                                                <div className="col-span-3 pt-0.5">
                                                    <span className="text-xs font-medium text-white block">Watch Time</span>
                                                </div>
                                                <div className="col-span-3 flex items-center gap-3 pt-1">
                                                    <div className="h-1 w-full bg-background-elevated rounded-full overflow-hidden">
                                                        <div className="h-full bg-primary shadow-[0_0_8px_rgba(99,102,241,0.5)] transition-all" style={{ width: `${(creator.scoreBreakdown.watchTime / 10) * 100}%` }}></div>
                                                    </div>
                                                    <span className="text-xs font-mono text-white">{creator.scoreBreakdown.watchTime}</span>
                                                </div>
                                                <div className="col-span-6 border-l border-border-subtle pl-4">
                                                    <p className="text-xs text-text-muted">Algorithm calculated average watch time against minimum campaign requirements.</p>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-12 gap-4 items-start">
                                                <div className="col-span-3 pt-0.5">
                                                    <span className="text-xs font-medium text-white block">Scale & Fit</span>
                                                </div>
                                                <div className="col-span-3 flex items-center gap-3 pt-1">
                                                    <div className="h-1 w-full bg-background-elevated rounded-full overflow-hidden">
                                                        <div className="h-full bg-primary shadow-[0_0_8px_rgba(99,102,241,0.5)] transition-all" style={{ width: `${(creator.scoreBreakdown.followerRangeFit / 15) * 100}%` }}></div>
                                                    </div>
                                                    <span className="text-xs font-mono text-white">{creator.scoreBreakdown.followerRangeFit}</span>
                                                </div>
                                                <div className="col-span-6 border-l border-border-subtle pl-4">
                                                    <p className="text-xs text-text-muted">Budget efficiency vs average expected views multiplier evaluated.</p>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-12 gap-4 items-start">
                                                <div className="col-span-3 pt-0.5">
                                                    <span className="text-xs font-medium text-white block">Hook Preference</span>
                                                </div>
                                                <div className="col-span-3 flex items-center gap-3 pt-1">
                                                    <div className="h-1 w-full bg-background-elevated rounded-full overflow-hidden">
                                                        <div className="h-full bg-primary shadow-[0_0_8px_rgba(99,102,241,0.5)] transition-all" style={{ width: `${(creator.scoreBreakdown.hookMatch / 15) * 100}%` }}></div>
                                                    </div>
                                                    <span className="text-xs font-mono text-white">{creator.scoreBreakdown.hookMatch}</span>
                                                </div>
                                                <div className="col-span-6 border-l border-border-subtle pl-4">
                                                    <p className="text-xs text-text-muted">Creator's primary hook matched against campaign's preferred hooks strategy.</p>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-12 gap-4 items-start">
                                                <div className="col-span-3 pt-0.5">
                                                    <span className="text-xs font-medium text-white block">Brand Safety</span>
                                                </div>
                                                <div className="col-span-3 flex items-center gap-3 pt-1">
                                                    <div className="h-1 w-full bg-background-elevated rounded-full overflow-hidden">
                                                        <div className={`h-full shadow-[0_0_8px_rgba(99,102,241,0.5)] transition-all ${creator.scoreBreakdown.brandSafetyPenalty < 0 ? 'bg-red-500' : 'bg-primary'}`} style={{ width: '100%' }}></div>
                                                    </div>
                                                    <span className={`text-xs font-mono font-bold ${creator.scoreBreakdown.brandSafetyPenalty < 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                                                        {creator.scoreBreakdown.brandSafetyPenalty < 0 ? `Penalty: ${creator.scoreBreakdown.brandSafetyPenalty}` : '0 Penalty'}
                                                    </span>
                                                </div>
                                                <div className="col-span-6 border-l border-border-subtle pl-4">
                                                    {creator.scoreBreakdown.brandSafetyPenalty < 0 ? (
                                                        <div className="space-y-1">
                                                            <p className="text-xs text-red-400 font-medium">Exclusions matched! Penalty Applied.</p>
                                                            {(creator.scoreBreakdown.penaltyReasons as string[]).map((reason, i) => (
                                                                <p key={i} className="text-[10px] text-text-muted flex items-center gap-1">
                                                                    <span className="text-red-500 font-bold">-</span> {reason}
                                                                </p>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <p className="text-xs text-text-muted">Zero flagged content detected. Passed exclusions check.</p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    <div className="p-4 border-t border-border-subtle bg-background-base flex items-center justify-between text-xs text-text-dim">
                        <span>
                            Showing {filteredCreators ? Math.min((currentPage - 1) * itemsPerPage + 1, filteredCreators.length) : 0}-{filteredCreators ? Math.min(currentPage * itemsPerPage, filteredCreators.length) : 0} of {filteredCreators?.length || 0} matched
                        </span>
                        <div className="flex gap-1">
                            <button
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="px-2 py-1 border border-border-subtle rounded hover:bg-background-surface hover:text-white transition-colors disabled:opacity-50"
                            >Prev</button>
                            <button
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages}
                                className="px-2 py-1 border border-border-subtle rounded hover:bg-background-surface hover:text-white transition-colors disabled:opacity-50"
                            >Next</button>
                        </div>
                    </div>
                </section>

                <aside className="col-span-12 lg:col-span-4 bg-background-base h-full flex flex-col overflow-hidden border-l border-border-subtle">
                    <div className="px-6 py-4 border-b border-border-subtle bg-background-base shrink-0">
                        <div className="flex items-center justify-between mb-2">
                            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                                <span className="material-symbols-outlined text-[20px] text-primary icon-thin">auto_awesome</span>
                                AI Brief
                            </h2>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 bg-[#030303] thin-scroll">
                        {!selectedCreatorId ? (
                            <div className="text-center py-20 text-text-dim text-sm flex flex-col items-center gap-4">
                                <span className="material-symbols-outlined text-4xl opacity-50 font-thin">person_search</span>
                                Select a creator to generate an AI Brief.
                            </div>
                        ) : isGeneratingBrief ? (
                            <div className="text-center py-20 text-text-dim text-sm flex flex-col items-center gap-4">
                                <span className="material-symbols-outlined animate-spin text-4xl text-primary font-thin">progress_activity</span>
                                <p>Generating brief...</p>
                            </div>
                        ) : briefError ? (
                            <div className="py-8 px-2 space-y-3">
                                <div className="flex items-center gap-2 text-red-400">
                                    <span className="material-symbols-outlined text-[20px]">error</span>
                                    <span className="text-sm font-medium">Generation failed</span>
                                </div>
                                <div className="bg-red-500/5 border border-red-500/20 rounded-lg p-4 max-h-60 overflow-y-auto thin-scroll">
                                    <p className="text-xs text-red-300 font-mono leading-relaxed break-all whitespace-pre-wrap">
                                        {briefError.message}
                                    </p>
                                </div>
                                <p className="text-xs text-text-dim">Check your API key and endpoint in Settings, then select a creator again.</p>
                            </div>
                        ) : currentBrief ? (
                            <>
                                <div className="flex border-b border-border-subtle mb-6 gap-6 justify-between items-center">
                                    <div className="flex gap-6">
                                        <button
                                            onClick={() => setAiTab('strategy')}
                                            className={`pb-2 text-sm font-medium transition-colors ${aiTab === 'strategy' ? 'text-primary border-b-2 border-primary' : 'text-text-muted hover:text-white border-b-2 border-transparent'}`}
                                        >
                                            Strategy
                                        </button>
                                        <button
                                            onClick={() => setAiTab('json')}
                                            className={`pb-2 text-sm font-medium transition-colors ${aiTab === 'json' ? 'text-primary border-b-2 border-primary' : 'text-text-muted hover:text-white border-b-2 border-transparent'}`}
                                        >
                                            Raw JSON
                                        </button>
                                    </div>
                                    {currentBrief && (currentBrief as any)._metadata && (
                                        <div className="pb-2 flex items-center gap-2">
                                            {(currentBrief as any)._metadata.isCached ? (
                                                <span className="bg-emerald-500/10 text-emerald-400 text-xs font-medium px-2.5 py-1 rounded-full border border-emerald-500/20 flex items-center gap-1.5" title="Loaded instantly from DB cache">
                                                    <span className="material-symbols-outlined text-[14px]">database</span> Cache Hit
                                                </span>
                                            ) : (
                                                <span className="bg-indigo-500/10 text-indigo-400 text-xs font-medium px-2.5 py-1 rounded-full border border-indigo-500/20 flex items-center gap-1.5" title="Generated fresh using LLM">
                                                    <span className="material-symbols-outlined text-[14px]">auto_awesome</span> Generated {(currentBrief as any)._metadata.attempts > 1 ? `in ${(currentBrief as any)._metadata.attempts} attempts` : '1st try'}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                                <div className="space-y-6">
                                    {aiTab === 'strategy' ? (
                                        <>
                                            <div className="bg-background-surface p-5 rounded-lg border border-border-subtle shadow-sm relative overflow-hidden">
                                                <div className="absolute top-0 right-0 w-24 h-24 bg-primary/5 blur-[50px] pointer-events-none"></div>
                                                <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                                                    <span className="material-symbols-outlined text-[18px] text-text-dim icon-thin">mail</span>
                                                    Outreach Message
                                                </h3>
                                                <p className="text-sm text-text-muted leading-relaxed mb-4 whitespace-pre-wrap">
                                                    {currentBrief.outreachMessage}
                                                </p>
                                            </div>

                                            <div className="bg-background-surface p-5 rounded-lg border border-border-subtle shadow-sm">
                                                <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                                                    <span className="material-symbols-outlined text-[18px] text-text-dim icon-thin">lightbulb</span>
                                                    Content Ideas
                                                </h3>
                                                <ul className="space-y-3">
                                                    {(currentBrief.contentIdeas as string[]).map((idea, idx) => (
                                                        <li key={idx} className="flex gap-3 text-sm text-text-muted">
                                                            <span className="text-primary/70 font-mono text-xs mt-0.5">0{idx + 1}</span>
                                                            {idea}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>

                                            <div className="bg-background-surface p-5 rounded-lg border border-border-subtle shadow-sm">
                                                <h3 className="text-sm font-medium text-white mb-3 flex items-center gap-2">
                                                    <span className="material-symbols-outlined text-[18px] text-text-dim icon-thin">psychology</span>
                                                    Suggested Hooks
                                                </h3>
                                                <ul className="space-y-3">
                                                    {(currentBrief.hooks as string[]).map((hook, idx) => (
                                                        <li key={idx} className="flex gap-3 text-sm text-text-muted">
                                                            <span className="text-primary/70 font-mono text-xs mt-0.5">0{idx + 1}</span>
                                                            "{hook}"
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        </>
                                    ) : (
                                        <div className="bg-background-surface p-5 rounded-lg border border-border-subtle shadow-sm overflow-x-auto thin-scroll">
                                            <pre className="text-xs text-emerald-400 font-mono">
                                                {JSON.stringify({
                                                    outreachMessage: currentBrief.outreachMessage,
                                                    contentIdeas: currentBrief.contentIdeas,
                                                    hooks: currentBrief.hooks
                                                }, null, 2)}
                                            </pre>
                                            {!(currentBrief as any)._metadata?.isCached && (currentBrief as any)._metadata?.rawJson && (
                                                <div className="mt-6 pt-4 border-t border-border-subtle">
                                                    <h4 className="text-[10px] text-text-dim uppercase font-bold mb-2">Raw LLM Output Processed</h4>
                                                    <pre className="text-[10px] text-text-muted font-mono whitespace-pre-wrap">
                                                        {(currentBrief as any)._metadata.rawJson}
                                                    </pre>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <div className="flex gap-3 pt-2">
                                        <button
                                            onClick={() => {
                                                if (selectedCampaignId && selectedCreatorId) {
                                                    generateBrief({ campaignId: selectedCampaignId, creatorId: selectedCreatorId, provider, force: true });
                                                }
                                            }}
                                            disabled={isGeneratingBrief}
                                            className="w-full py-2 px-4 bg-transparent border border-border-subtle rounded-lg text-sm font-medium text-text-muted hover:bg-background-elevated hover:text-white transition-colors disabled:opacity-50"
                                        >
                                            Regenerate
                                        </button>
                                    </div>
                                </div>
                            </>
                        ) : null}
                    </div>
                </aside>
            </main>
        </div >
    );
}
