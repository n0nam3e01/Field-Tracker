import type { Lang } from "./format";

/** One-sentence explanations behind the "?" buttons. Plain words; no numbers, so nothing here needs a source. */
export type Term = "frostFree" | "nineOfTen" | "middle" | "levels" | "soil" | "dry" | "greenness" | "rotation" | "legume";

export const GLOSSARY: Record<Lang, Record<Term, { word: string; text: string }>> = {
  en: {
    frostFree: { word: "Days without frost", text: "The days between the last spring frost and the first autumn frost, when the air stayed above 0 °C." },
    nineOfTen: { word: "In 9 of 10 years", text: "In 9 years out of 10 it was like this; in about 1 year in 10 it was later (or earlier)." },
    middle: { word: "Middle value", text: "Put all past seasons in order: half had less, half had more than this value." },
    levels: { word: "As usual, Worse, Much worse, Better", text: "Compared with this place's seasons since 1981. Worse than usual: as bad or worse happens only 2–3 years out of 10. Much worse: 1 year out of 10 or less. Better than usual: at least 3 years in 4 were worse. As usual: everything else." },
    soil: { word: "Soil moisture", text: "How wet the soil around the roots was, from 0% (dry) to 100% (full of water), as estimated by NASA for the whole area." },
    dry: { word: "Longest dry spell", text: "The most days in a row with almost no rain or snow in the season." },
    greenness: { word: "Plant greenness", text: "A satellite picture where green means growing plants and brown means bare or dry land." },
    rotation: { word: "Crop rotation", text: "The order of crops on one field over the years, for example wheat, then wheat, then barley." },
    legume: { word: "Legume", text: "Pea, lentil or chickpea: crops that can add nitrogen to the soil for the next crop." },
  },
  ru: {
    frostFree: { word: "Дней без заморозков", text: "Дни между последним весенним и первым осенним заморозком, когда воздух не опускался ниже 0 °C." },
    nineOfTen: { word: "В 9 годах из 10", text: "Так было в 9 годах из 10; примерно в 1 году из 10 было позже (или раньше)." },
    middle: { word: "Середина", text: "Если выстроить все прошлые сезоны по порядку, у половины было меньше, у половины больше." },
    levels: { word: "Как обычно, Хуже, Намного хуже, Лучше", text: "Сравнение с сезонами этого места с 1981 года. Хуже обычного — так плохо или хуже бывает лишь 2–3 года из 10. Намного хуже — 1 год из 10 или реже. Лучше обычного — хотя бы 3 года из 4 были хуже. Как обычно — всё остальное." },
    soil: { word: "Влажность почвы", text: "Насколько мокрой была почва у корней: от 0 % (сухая) до 100 % (полна воды), по оценке NASA для всей округи." },
    dry: { word: "Дольше всего без дождя", text: "Самое большое число дней подряд почти без дождя и снега за сезон." },
    greenness: { word: "Зелень растений", text: "Снимок со спутника: зелёный цвет — растущие растения, коричневый — голая или сухая земля." },
    rotation: { word: "Севооборот", text: "Порядок культур на одном поле по годам, например пшеница, пшеница, ячмень." },
    legume: { word: "Бобовые", text: "Горох, чечевица, нут: культуры, которые могут оставить в почве азот для следующей культуры." },
  },
  kk: {
    frostFree: { word: "Үсіксіз күндер", text: "Көктемгі соңғы үсік пен күзгі алғашқы үсік арасындағы, ауа 0 °C-тан төмен түспеген күндер." },
    nineOfTen: { word: "10 жылдың 9-ында", text: "10 жылдың 9-ында осылай болды; шамамен 10 жылдың 1-інде кешірек (немесе ертерек) болды." },
    middle: { word: "Ортаңғы мән", text: "Өткен маусымдарды ретімен қойсақ, жартысында бұдан аз, жартысында бұдан көп болды." },
    levels: { word: "Әдеттегідей, Нашар, Әлдеқайда нашар, Жақсы", text: "Осы жердің 1981 жылдан бергі маусымдарымен салыстыру. Әдеттегіден нашар — мұндай не нашар 10 жылдың 2–3-інде ғана болады. Әлдеқайда нашар — 10 жылдың 1-інде не сирек. Әдеттегіден жақсы — кемінде 4 жылдың 3-і нашар болған. Әдеттегідей — қалғаны." },
    soil: { word: "Топырақ ылғалдылығы", text: "Тамыр маңындағы топырақтың ылғалдылығы: 0 %-дан (құрғақ) 100 %-ға дейін (суға толы), бүкіл аймақ үшін NASA бағалауы." },
    dry: { word: "Ең ұзақ құрғақ кезең", text: "Егіс маусымы ішінде жаңбыр мен қар дерлік болмаған қатарынан ең көп күн." },
    greenness: { word: "Өсімдік жасылдығы", text: "Спутник суреті: жасыл — өсіп тұрған өсімдіктер, қоңыр — жалаңаш немесе құрғақ жер." },
    rotation: { word: "Ауыспалы егіс", text: "Бір алқаптағы дақылдардың жылдар бойынша реті, мысалы бидай, бидай, арпа." },
    legume: { word: "Бұршақ тұқымдастар", text: "Бұршақ, жасымық, ноқат: келесі дақылға топыраққа азот қалдыра алатын дақылдар." },
  },
};
