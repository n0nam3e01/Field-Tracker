import { GRID_LAT_DEG, GRID_LON_DEG, GRID_SOURCE_URL } from "@/lib/power/grid";
import type { PowerSeries } from "@/lib/power/types";
import { useLang } from "@/lib/i18n/lang";
import styles from "./DataMethod.module.css";

/** One panel that lists every dataset, its resolution and coverage, each processing step, and the limits. */
export function DataMethod({ series }: { series: PowerSeries | null }) {
  const lang = useLang();
  if (lang === "en") return <DataMethodEn series={series} />;
  // Kazakh: the long technical panel is shown in Russian for now (said in Kazakh above it).
  return (
    <>
      {lang === "kk" && <p lang="kk">Техникалық сипаттама әзірге орыс тілінде.</p>}
      <DataMethodRu series={series} />
    </>
  );
}

function DataMethodEn({ series }: { series: PowerSeries | null }) {
  return (
    <section aria-labelledby="data-method" className={styles.section}>
      <h3 id="data-method" className={styles.heading}>Data &amp; method</h3>
      <p className={styles.subtitle}>For your agronomist, and to check the numbers.</p>
      <details className={styles.panel}>
        <summary>Data, method, limits</summary>

        <h3>Datasets</h3>
        <dl className={styles.list}>
          <dt>NASA POWER Daily API (weather)</dt>
          <dd>
            T2M_MIN (daily minimum air temperature at 2&nbsp;m, °C), T2M_MAX (daily maximum, °C), T2M (daily mean, °C),
            PRECTOTCORR (corrected precipitation, mm/day). Grid {GRID_LAT_DEG}° × {GRID_LON_DEG}° (
            <a href={GRID_SOURCE_URL} target="_blank" rel="noreferrer">
              POWER methodology
            </a>
            ), about 56 × 40–44&nbsp;km here. Daily from 1 January 1981 to the latest day POWER has published (usually 2–3
            days ago). A saved copy up to 31 October 2026 works offline; later days are fetched live. Seasons 1981–2026 come
            from MERRA-2; the newest weeks from GEOS-IT, which POWER may revise (checked in the API headers at Astana).
            {series && (
              <>
                {" "}
                This place: API {series.source.apiVersion}, sources {series.source.sources.join(", ")}, time standard{" "}
                {series.source.timeStandard}, downloaded {series.source.downloaded}.{" "}
                <a href={series.source.requestUrl} target="_blank" rel="noreferrer">
                  Request URL
                </a>
                . Data through {series.end}.
                {series.liveUpdate && (
                  <>
                    {" "}
                    Saved copy through {series.liveUpdate.snapshotEnd}; {series.liveUpdate.start} to {series.liveUpdate.end} fetched live on{" "}
                    {series.liveUpdate.downloaded} (sources {series.liveUpdate.sources.join(", ")},{" "}
                    <a href={series.liveUpdate.requestUrl} target="_blank" rel="noreferrer">
                      request URL
                    </a>
                    ).
                  </>
                )}
              </>
            )}
          </dd>
          <dt>NASA POWER Daily API (soil)</dt>
          <dd>
            GWETROOT, root-zone soil wetness, unitless: 0 = completely dry, 1 = saturated. Same grid, points and days. A
            model estimate (MERRA-2), not a field measurement. Downloaded 15 November 2026 for the 4 demo places; a drawn
            field gets it in the same live request.
            {series?.soilSource && (
              <>
                {" "}
                <a href={series.soilSource.requestUrl} target="_blank" rel="noreferrer">
                  Request URL
                </a>
                .
              </>
            )}
          </dd>
          <dt>Crop properties</dt>
          <dd>
            Government of Saskatchewan (days to maturity, breaks between related crops, legume nitrogen), Ontario
            (buckwheat), FAO Training Manual 3 (seasonal water need; growing period of crops Saskatchewan does not list).
            Global or Canadian reference values, not from Kazakhstan. Links: the source list above.
          </dd>
          <dt>NASA GIBS imagery (Satellite and NDVI views)</dt>
          <dd>
            MODIS Terra Corrected Reflectance (True Color), from 24 Feb 2000, and MODIS Terra NDVI 8-day composite, from 12
            Feb 2025 (GIBS WMTS capabilities, read 15 Nov 2026). Zoom level 9, about 180&nbsp;m per pixel here.
            GIBS stopped both layers in early December 2026; true colour for later summers comes from VIIRS NOAA-20. The
            picture is always a summer day of the shown season, when fields can be told apart: for true colour the clearest
            day between 25 June and 10 August (picked from small previews, scripts/pick-clear-days.mjs), for greenness 15
            July. If a season has no picture, the latest year is shown. The date is on the map. Needs the
            internet. Context only: no result is computed from these. Clouds can hide the ground; true colour joins several
            passes, so seams can show. NDVI runs from 0.1 (bare, dry or sparse) to 1.0 (dense green plants); values below 0,
            such as water, are clear. Low values can also be cloud or snow.
          </dd>
          <dt>NASA HLS imagery (Satellite view, zoomed in)</dt>
          <dd>
            Harmonized Landsat Sentinel-2: HLS S30 (Sentinel-2), 30&nbsp;m, from GIBS up to zoom
            level 12 (capabilities read 24 Nov 2026). From zoom 10, four Sentinel-2 days near the image date are laid over MODIS, nearest day on top. One day covers only part of the area and may be cloudy. Display only.
          </dd>
          <dt>Land condition by region (Kazakhstan official reporting)</dt>
          <dd>
            Eroded agricultural and arable land, Akmola, Kostanay and North Kazakhstan regions, as of 1 November 2022:
            Ministry of Ecology, National Report on the State of the Environment for 2022 (Table 5.4); arable area from the
            same report&apos;s regional sections. The eroded share of arable land is our calculation (not for Kostanay: no
            arable area in the report). National context: 21.31% of land degraded in 2019 (SDG 15.3.1, UNCCD). Region-wide
            totals; they say nothing about one field. Humus, bonitet and salinity by region: not found in public reports.
            Links and table rows: the source list above and data/land in the repository.
          </dd>
          <dt>Map borders</dt>
          <dd>Natural Earth country and province borders (public domain), clipped to this area.</dd>
          <dt>Weather station for the check</dt>
          <dd>NOAA GHCN-Daily, station KZ000028952 Kustanai (WMO 28952), daily precipitation and minimum temperature, 1902–2025 with gaps after 2005; see data/stations in the repository.</dd>
        </dl>

        <h3>How we count</h3>
        <ol className={styles.steps}>
          <li>Download daily POWER series for 4 demo points once and save them, so the demo works offline.</li>
          <li>Check units (°C, mm/day), that every day is present and in order, and the fill value (−999, none found).</li>
          <li>
            Growing season 1 April – 30 September (our choice for northern Kazakhstan). Per season: the longest run of days
            with precipitation under 1&nbsp;mm (CDD) and the days with a minimum below 0&nbsp;°C (FD), ETCCDI definitions,
            inside the season only.
          </li>
          <li>
            Soil moisture: mean daily GWETROOT over the same season, rounded to 2 decimals and shown in percent.
            Lower (drier) ranks worse.
            Checks: unitless, all values within 0–1, same days and point as the weather.
          </li>
          <li>
            Rank the season against the other seasons since 1981 at the same point. &quot;Much worse than usual&quot;: among the worst
            10% (about 1 season in 10). &quot;Worse than usual&quot;: among the worst 25% (about 1 in 4), but not the worst 10%.
            &quot;Better than usual&quot;: at least 75% of the other seasons were strictly worse. These cut-offs are our choice.
          </li>
          <li>
            Days between frosts per calendar year: from the last day below 0&nbsp;°C before 15 July to the first on or after
            it. The season and the 15 July split suit northern Kazakhstan; check them for a field elsewhere.
          </li>
          <li>
            &quot;When to sow&quot;: for a sowing date (1 April – 30 June) and N days to harvest, count the years with no
            minimum below 0&nbsp;°C in the N days from sowing. The same date is tried on every year, as a farmer has to
            choose it in advance. The best date is the one with the most such years (the middle of the longest run if
            several tie); neighbouring dates with at most 2 fewer such years are shown as the range. The same count is used
            in &quot;What to sow&quot;: each crop on its own best date. Days are your value, or the middle of the
            source&apos;s range. A separate Python check
            (scripts/check_best_sowing.py) gives the same numbers for the 4 saved towns. Dates are days of the year, so in
            leap years they fall one calendar day earlier.
          </li>
          <li>Typical year: share of years with frost in each month and the median monthly precipitation, 1981–2025.</li>
          <li>
            Independent check: POWER at the Kostanay point against NOAA GHCN-Daily station Kustanai (about 1&nbsp;km away),
            25 growing seasons 1981–2005 for precipitation, 26 (1981–2006) for minimum temperature. Correlation per season:
            precipitation total 0.80, longest dry spell 0.87 (0.44 without the extreme 1991 season), frost days 0.89. On
            average POWER gives 6&nbsp;mm less rain per season, a longest dry spell about 2 days shorter and 4 more frost
            days than the station. Both frost dates are about 2 days later in POWER, so days between frosts differ by under a
            day on average. The station&apos;s longest dry spell is also 1991. Other points and later years are not checked.
          </li>
          <li>
            Your field: the outline&apos;s area is computed on a sphere (as in Leaflet.draw and Turf); its centre is the
            average of the corners. Weather for the centre comes from a live NASA POWER request, same period and parameters
            as the demo places, checked the same way.
          </li>
          <li>
            Main results for the 4 demo places (season indices, ranks, days between frosts, frost dates, typical year) were
            also computed separately in Python from the raw files; automated tests check the app matches them.
          </li>
        </ol>

        <h3>Limits</h3>
        <ul className={styles.steps}>
          <li>One weather point covers tens of kilometres. It describes the area, not your field.</li>
          <li>The weather is a NASA model estimate (MERRA-2), not station measurements. A nearby station can differ.</li>
          <li>Colours show a season was unusual here, not that crops were damaged.</li>
          <li>Frost means air at 2&nbsp;m below 0&nbsp;°C, averaged over the area. Many crops survive a light frost.</li>
          <li>
            Soil moisture is a model estimate for the area, not checked on the ground. No soil type, fertility, pests,
            prices or equipment. No yield or income forecast.
          </li>
          <li>
            The 4 demo places work offline. Your field and the Satellite and NDVI views need the internet. Season dates suit
            northern Kazakhstan.
          </li>
        </ul>

        <h3>Use of AI</h3>
        <p>
          The team had the idea. An AI assistant (Claude) helped write and test code, check data and draft text. All data
          on screen comes from the sources above.
        </p>
        <p>
          &quot;In short&quot; in the tip under &quot;What to sow&quot; is written by Google Gemini once you have chosen three crops. The place name, the crops and the numbers are sent to it.
          It gets only
          the options and reasons the app has already chosen, and may cite only the sources listed there. The app rejects an
          answer with a number, a crop, a web link or a source that is not in those facts, or with an option left out. The
          text is labelled as AI-written; the table stays the reference.
        </p>
      </details>
    </section>
  );
}

/** The same panel in Russian (also shown to Kazakh readers for now, hence the lang mark). Numbers, dates and claims are the same as in the English panel. */
function DataMethodRu({ series }: { series: PowerSeries | null }) {
  return (
    <section lang="ru" aria-labelledby="data-method" className={styles.section}>
      <h3 id="data-method" className={styles.heading}>Данные и метод</h3>
      <p className={styles.subtitle}>Для агронома и для проверки цифр.</p>
      <details className={styles.panel}>
        <summary>Данные, расчёт, ограничения</summary>

        <h3>Наборы данных</h3>
        <dl className={styles.list}>
          <dt>NASA POWER Daily API (погода)</dt>
          <dd>
            T2M_MIN (суточный минимум температуры воздуха на 2&nbsp;м, °C), T2M_MAX (суточный максимум, °C), T2M
            (среднесуточная, °C), PRECTOTCORR (скорректированные осадки, мм/сутки). Сетка {GRID_LAT_DEG}° × {GRID_LON_DEG}° (
            <a href={GRID_SOURCE_URL} target="_blank" rel="noreferrer">
              методика POWER
            </a>
            ), здесь около 56 × 40–44&nbsp;км. По дням с 1 января 1981 года до последнего опубликованного дня (обычно 2–3
            дня назад). Сохранённая копия по 31 октября 2026 года работает без интернета; дни после неё подгружаются.
            Сезоны 1981–2026 — из MERRA-2; последние недели — из GEOS-IT, POWER может их уточнить (проверено по заголовкам
            API в точке Астаны).
            {series && (
              <>
                {" "}
                Это место: API {series.source.apiVersion}, источники {series.source.sources.join(", ")}, стандарт времени{" "}
                {series.source.timeStandard}, загружено {series.source.downloaded}.{" "}
                <a href={series.source.requestUrl} target="_blank" rel="noreferrer">
                  URL запроса
                </a>
                . Данные по {series.end}.
                {series.liveUpdate && (
                  <>
                    {" "}
                    Сохранённая копия по {series.liveUpdate.snapshotEnd}; с {series.liveUpdate.start} по {series.liveUpdate.end} подгружено{" "}
                    {series.liveUpdate.downloaded} (источники {series.liveUpdate.sources.join(", ")},{" "}
                    <a href={series.liveUpdate.requestUrl} target="_blank" rel="noreferrer">
                      URL запроса
                    </a>
                    ).
                  </>
                )}
              </>
            )}
          </dd>
          <dt>NASA POWER Daily API (почва)</dt>
          <dd>
            GWETROOT, влажность почвы у корней, без единиц: 0 — совсем сухо, 1 — насыщена водой. Та же сетка, точки и дни.
            Расчёт по модели (MERRA-2), не замер в поле. Загружено 15 ноября 2026 года для 4 демо-мест; нарисованное поле
            получает её тем же живым запросом.
            {series?.soilSource && (
              <>
                {" "}
                <a href={series.soilSource.requestUrl} target="_blank" rel="noreferrer">
                  URL запроса
                </a>
                .
              </>
            )}
          </dd>
          <dt>Свойства культур</dt>
          <dd>
            Правительство Саскачевана (сроки созревания, перерывы между родственными культурами, азот от бобовых), Онтарио
            (гречиха), учебное пособие FAO № 3 (потребность в воде; сроки культур, которых нет у Саскачевана). Мировые или канадские справочные
            значения, не казахстанские. Ссылки — в блоке «Источники данных о культурах» на этой вкладке.
          </dd>
          <dt>Снимки NASA GIBS (виды «Спутник» и NDVI)</dt>
          <dd>
            MODIS Terra Corrected Reflectance (True Color), с 24 февраля 2000 года, и MODIS Terra NDVI, 8-дневный композит, с
            12 февраля 2025 года (возможности GIBS WMTS, прочитано 15 ноября 2026 года). Масштаб 9, здесь около 180&nbsp;м на
            пиксель. GIBS перестал обновлять оба слоя в начале декабря 2026 года; для следующих лет естественные
            цвета берутся из VIIRS NOAA-20. Снимок всегда летний, за выбранный сезон, когда поля хорошо различимы: в
            естественных цветах — самый ясный день с 25 июня по 10 августа (выбран по маленьким копиям снимков,
            scripts/pick-clear-days.mjs), для зелени — 15 июля. Если за сезон снимков нет, показан последний год. Дата — на
            карте.
            Нужен интернет. Только для контекста: результаты по ним не считаются. Облака могут закрывать землю; снимок в
            естественных цветах собран из нескольких пролётов, поэтому видны швы. NDVI — от 0,1 (голая, сухая или редкая
            растительность) до 1,0 (густые зелёные растения); ниже 0, например вода, — прозрачно. Низкие значения дают и
            облака или снег.
          </dd>
          <dt>Снимки NASA HLS (вид «Спутник» при приближении)</dt>
          <dd>
            Harmonized Landsat Sentinel-2: HLS S30 (Sentinel-2), 30&nbsp;м, GIBS отдаёт их до
            масштаба 12 (возможности прочитаны 24 ноября 2026 года). С масштаба 10 поверх MODIS кладутся 4 дня рядом с датой снимка, ближайший сверху. Один день покрывает только часть территории и бывает облачным. Только для
            показа.
          </dd>
          <dt>Состояние земель по областям (официальная отчётность Казахстана)</dt>
          <dd>
            Эродированные с/х угодья и пашня Акмолинской, Костанайской и Северо-Казахстанской областей на 1 ноября 2022 года:
            Национальный доклад Минэкологии о состоянии окружающей среды за 2022 год (табл. 5.4); площадь пашни — из разделов
            об областях того же доклада. Доля эродированной пашни — наш расчёт (для Костанайской нет: площади пашни в докладе
            нет). По стране: 21,31% земель деградировано в 2019 году (ЦУР 15.3.1, UNCCD). Это итоги по области, не по полю.
            Гумус, бонитет и засолённость по областям в открытых отчётах не найдены. Ссылки и строки таблиц — в списке
            источников выше и в data/land репозитория.
          </dd>
          <dt>Границы на карте</dt>
          <dd>Границы стран и областей Natural Earth (общественное достояние), обрезанные по этому району.</dd>
          <dt>Метеостанция для проверки</dt>
          <dd>NOAA GHCN-Daily, станция KZ000028952 Kustanai (WMO 28952), суточные осадки и минимальная температура, 1902–2025 с пропусками после 2005 года; см. data/stations в репозитории.</dd>
        </dl>

        <h3>Как считаем</h3>
        <ol className={styles.steps}>
          <li>Один раз скачать суточные ряды POWER для 4 демо-точек и сохранить, чтобы демо работало без интернета.</li>
          <li>Проверить единицы (°C, мм/сутки), что все дни на месте и по порядку, и значение-заполнитель (−999, не найдено).</li>
          <li>
            Сезон 1 апреля – 30 сентября (наш выбор для севера Казахстана). Для каждого сезона: самая длинная серия дней с
            осадками меньше 1&nbsp;мм (CDD) и число дней с минимумом ниже 0&nbsp;°C (FD), по ETCCDI, только внутри сезона.
          </li>
          <li>
            Влажность почвы: среднее суточного GWETROOT за тот же сезон, до 2 знаков, на экране в процентах.
            Меньше (суше) — хуже. Проверки: без
            единиц, все значения в 0–1, те же дни и точка, что у погоды.
          </li>
          <li>
            Сравнить сезон с другими сезонами с 1981 года в той же точке. «Намного хуже обычного» — среди 10% худших (примерно 1 сезон из
            10). «Хуже обычного» — среди 25% худших (примерно 1 из 4), но не среди 10%. «Лучше обычного» — хотя бы 75% других
            сезонов были строго хуже. Пороги — наш выбор.
          </li>
          <li>
            Дни между заморозками по годам: от последнего дня ниже 0&nbsp;°C до 15 июля до первого 15 июля или позже. Сезон
            и граница 15 июля подобраны для севера Казахстана; для другого места их надо проверить.
          </li>
          <li>
            «Когда сеять»: для даты посева (1 апреля – 30 июня) и N дней до уборки посчитать годы, где за N дней от посева
            минимум ни разу не был ниже 0&nbsp;°C. Одну и ту же дату проверяем на всех годах: фермер выбирает её заранее.
            Лучшая дата — та, с которой таких лет больше всего (если дат несколько — середина самой длинной серии); в
            промежуток входят соседние даты, где таких лет меньше не больше чем на 2. Тот же счёт — в «Что сеять»: каждая
            культура в свой лучший день. Дни до уборки — ваше значение или середина диапазона из источника. Отдельный расчёт на Python (scripts/check_best_sowing.py) даёт те
            же числа для 4 сохранённых городов. Даты — дни года, поэтому в високосные годы они на календарный день раньше.
          </li>
          <li>Типичный год: доля лет с заморозками в каждом месяце и медиана месячных осадков, 1981–2025.</li>
          <li>
            Независимая проверка: POWER в точке Костаная против станции NOAA GHCN-Daily Kustanai (около 1&nbsp;км), 25
            сезонов 1981–2005 по осадкам и 26 (1981–2006) по минимальной температуре. Корреляция по сезонам: сумма осадков
            0,80, самый длинный засушливый период 0,87 (0,44 без экстремального 1991 года), дни с заморозками 0,89. В
            среднем POWER даёт на 6&nbsp;мм меньше осадков за сезон, засушливый период примерно на 2 дня короче и на 4 дня с
            заморозками больше, чем станция. Обе даты заморозков в POWER примерно на 2 дня позже, поэтому дни между
            заморозками в среднем различаются меньше чем на день. Самый длинный засушливый период на станции тоже в 1991
            году. Другие точки и более поздние годы так не проверялись.
          </li>
          <li>
            Ваше поле: площадь контура считается на сфере (как в Leaflet.draw и Turf), центр — среднее углов. Погода для
            центра — живой запрос к NASA POWER за тот же период и с теми же параметрами, что для демо-мест, с теми же
            проверками.
          </li>
          <li>
            Основные результаты для 4 демо-мест (индексы сезонов, места, дни между заморозками, даты заморозков, типичный
            год) также посчитаны отдельно на Python по исходным файлам; автотесты проверяют совпадение.
          </li>
        </ol>

        <h3>Ограничения</h3>
        <ul className={styles.steps}>
          <li>Одна точка погоды охватывает десятки километров. Это округа, а не ваше поле.</li>
          <li>Погода — расчёт NASA по модели (MERRA-2), не замеры метеостанций. Ближайшая станция может показать другое.</li>
          <li>Цвет значит, что сезон был необычным здесь, а не что посевы пострадали.</li>
          <li>Заморозок — воздух на 2&nbsp;м холоднее 0&nbsp;°C, в среднем по округе. Многие культуры переносят лёгкий заморозок.</li>
          <li>
            Влажность почвы — расчёт по модели для округи, без проверки на земле. Тип и плодородие почвы, вредители, цены,
            техника неизвестны. Урожай и доход не прогнозируются.
          </li>
          <li>
            4 демо-места работают без интернета. Вашему полю и видам «Спутник» и NDVI нужен интернет. Сроки сезона — для
            севера Казахстана.
          </li>
        </ul>

        <h3>Использование ИИ</h3>
        <p>
          Идея — команды. ИИ-ассистент (Claude) помогал писать и тестировать код, проверять данные и готовить тексты,
          включая перевод. Все данные на экране — из источников выше.
        </p>
        <p>
          «Коротко» в совете во вкладке «Что сеять» пишет Google Gemini, когда вы выбрали три культуры. Ему уходят название места, культуры и цифры. Он получает только варианты и причины, которые уже выбрало приложение, и может
          ссылаться только на указанные там источники. Приложение отклоняет ответ, если в нём есть число, культура, ссылка или
          источник не из этих фактов или пропущен вариант. Текст помечен как написанный ИИ; главное — таблица.
        </p>
      </details>
    </section>
  );
}
