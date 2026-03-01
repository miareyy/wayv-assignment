import { env } from "~/env";
import { z } from "zod";

export const aiBriefSchema = z.object({
    outreachMessage: z.string().describe("İçerik üreticisine gönderilecek kişiselleştirilmiş ilk mesaj"),
    contentIdeas: z.array(z.string()).length(5, "Tam olarak 5 içerik fikri olmalı"),
    hooks: z.array(z.string()).length(3, "Tam olarak 3 kanca önerisi olmalı")
});

export async function generateAiBrief(campaign: any, creator: any, provider: 'codefast' | 'openai' = 'codefast') {
    const systemPrompt = `Sen Wayv Agency için çalışan uzman bir Influencer Marketing yapay zeka asistanısın.
Görevin, markanın kampanya bilgilerini ve içerik üreticisinin (creator) profilini analiz ederek kişiselleştirilmiş bir brief oluşturmaktır.

KESİN KURALLAR:
1. Yalnızca ve yalnızca geçerli bir JSON objesi döndüreceksin.
2. JSON objesi dışında hiçbir selamlama, açıklama veya markdown kodu (\`\`\`json vb.) kullanmayacaksın.
3. Yasaklı kelimeler (doNotUseWords) listesindeki kelimeleri ASLA kullanmayacaksın.
4. "contentIdeas" dizisi tam olarak 5 elemanlı olmalıdır.
5. "hooks" dizisi tam olarak 3 elemanlı olmalıdır.
6. outreachMessage içerisine ASLA markdown bold (** vb) koyma, düz ve profesyonel bir metin yaz. Çıktıda newline (\n) bolca kullan ki paragraflar ayrılsın ve metin çok özenli/okunaklı görünsün.
7. The outreachMessage and contentIdeas MUST BE written in English (or the native language of the targetCountry: ${campaign.targetCountry}).

BEKLENEN JSON ŞEMASI:
{
  "outreachMessage": "İçerik üreticisine markayı tanıtan ve işbirliği teklif eden, markanın ses tonuna uygun kişiselleştirilmiş ilk mesaj (String)",
  "contentIdeas": [
    "Fikir 1",
    "Fikir 2",
    "Fikir 3",
    "Fikir 4",
    "Fikir 5"
  ],
  "hooks": [
    "Kanca 1 (Kısa, dikkat çekici, istenen kanca türlerine uygun)",
    "Kanca 2",
    "Kanca 3"
  ]
}`;

    const userPrompt = `Lütfen aşağıdaki verilere dayanarak istenen JSON çıktısını oluştur:

Marka: ${campaign.brand}
Amaç: ${campaign.objective}
Ses Tonu: ${campaign.tone}
İstenen Kanca Türleri: ${campaign.preferredHookTypes.join(', ')}
YASAKLI KELİMELER: ${campaign.doNotUseWords && campaign.doNotUseWords.length > 0 ? campaign.doNotUseWords.join(', ') : 'Yok'}

Kullanıcı Adı: ${creator.username}
Nişler (Niches): ${creator.niches.join(', ')}
İçerik Stili: ${creator.contentStyle}`;

    let attempts = 0;
    let finalJson = null;
    let lastError = "";
    let lastBadOutput = "";

    while (attempts < 3 && !finalJson) {
        attempts++;
        try {
            let messages = [];

            if (attempts === 1) {
                messages = [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: userPrompt }
                ];
            } else {
                const repairSystemPrompt = `Sen bir JSON düzeltme asistanısın. Önceki bir isteğe verdiğin yanıt JSON şema doğrulamasından (Zod) geçemedi.
Görevin, aşağıdaki hata detaylarını analiz etmek ve hataları giderilmiş, şemaya tam uyumlu, temiz ve geçerli JSON verisini tekrar döndürmektir. Açıklama yazma, sadece JSON döndür.`;

                const repairUserPrompt = `Ürettiğin Hatalı Çıktı:
${lastBadOutput}

Sistemin Tespit Ettiği Hata (Zod Error):
${lastError}

Lütfen bu hataları düzelt ve geçerli JSON'ı tekrar oluştur.`;

                messages = [
                    { role: "system", content: repairSystemPrompt },
                    { role: "user", content: repairUserPrompt }
                ];
            }

            const isOpenAI = provider === 'openai';
            const resolvedUrl = isOpenAI ? env.OPENAI_API_URL : env.CODEFAST_API_URL;
            const resolvedKey = isOpenAI ? env.OPENAI_API_KEY : env.CODEFAST_API_KEY;

            if (!resolvedUrl) throw new Error(`API URL not configured for provider: ${provider}. Check your .env file.`);

            const response = await fetch(resolvedUrl, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${resolvedKey}`
                },
                body: JSON.stringify({
                    model: isOpenAI ? "gpt-4o" : "gpt-5.2",
                    messages: messages,
                    ...(isOpenAI ? {} : { input: messages.map(m => `[${m.role.toUpperCase()}]\n${m.content}`).join("\n\n") })
                })
            });

            const rawResponse = await response.text();


            let responseText = rawResponse;

            try {
                const parsedRaw = JSON.parse(rawResponse);
                if (parsedRaw.choices?.[0]?.message?.content) {
                    responseText = parsedRaw.choices[0].message.content;
                } else if (parsedRaw.text) {
                    responseText = parsedRaw.text;
                } else if (parsedRaw.response) {
                    responseText = parsedRaw.response;
                }
            } catch (e) {
                const lines = rawResponse.split('\n');
                let combined = "";
                for (const line of lines) {
                    if (!line.trim()) continue;
                    try {
                        const chunk = JSON.parse(line.replace(/^data:\s*/, ''));
                        if (chunk.text) combined += chunk.text;
                    } catch (err) { }
                }
                if (combined) responseText = combined;
            }

            lastBadOutput = responseText;

            const jsonMatch = responseText.match(/\{[\s\S]*\}/);
            if (!jsonMatch) throw new Error("Could not extract JSON out of response string JSON formatı bulunamadı.");

            const parsedJson = JSON.parse(jsonMatch[0]);

            finalJson = aiBriefSchema.parse(parsedJson);

        } catch (error: any) {
            if (error instanceof z.ZodError) {
                lastError = error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ');
            } else {
                lastError = error.message;
            }
            console.log(`[Validation Failed Attempt ${attempts}]:`, lastError);
        }
    }

    if (!finalJson) {
        throw new Error(
            `API Error: ${lastError}\n\nRaw response:\n${lastBadOutput ? lastBadOutput.substring(0, 600) : '(empty)'}`
        );
    }

    return {
        json: finalJson,
        rawString: lastBadOutput,
        attempts: attempts
    };
}
