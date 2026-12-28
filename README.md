# Onilab Tools · Free UK Tax Calculator & Korean OEM Cost Calculator

Free web tools for small businesses that run entirely in the browser: no sign-up, no tracking, no build step and no external requests. This repository is published with GitHub Pages at **https://onilab-tools.github.io/**.

| Page | What it is | Link |
| --- | --- | --- |
| Hub | Index of the tools, CSV downloads and workbooks | https://onilab-tools.github.io/ |
| UK tax calculator | UK sole trader Income Tax, Class 4 National Insurance and Making Tax Digital deadlines for 2026/27 and 2027/28 | https://onilab-tools.github.io/uk-tax/ |
| Deadlines CSV | 28 Self Assessment and Making Tax Digital dates, 6 Apr 2026 to 31 Jan 2029 | https://onilab-tools.github.io/uk-tax/uk_tax_deadlines_2026_2028.csv |
| Expenses CSV | 89 allowable expense lines with the record to keep for each | https://onilab-tools.github.io/uk-tax/uk_allowable_expenses_checklist.csv |
| OEM cost calculator | 한국어. Cosmetics and supplement OEM first-order cost, margin, break-even and cash needed | https://onilab-tools.github.io/oem-calc/ |

All figures and fee schedules were checked on **27 December 2026**. UK tax figures are from GOV.UK. Korean OEM fee rates are from public Smart Store, Coupang Marketplace and Toss Payments fee pages.

---

## What is in this repository

| Path | What it is |
| --- | --- |
| `index.html` | The hub page. Static HTML and CSS, no JavaScript. |
| `uk-tax/index.html` | UK sole trader tax calculator 2026/27 and 2027/28. One offline HTML file: Income Tax, Class 4 National Insurance, Class 2, payments on account, Making Tax Digital start date and a D-Day countdown to each quarterly deadline. |
| `uk-tax/uk_tax_deadlines_2026_2028.csv` | 28 tax deadlines with weekday and the weekend payment rule written out. |
| `uk-tax/uk_allowable_expenses_checklist.csv` | 89 expense lines: what a sole trader can and cannot claim, by category. |
| `uk-tax/LICENSE` | MIT licence for the UK tax calculator. |
| `oem-calc/index.html` | 화장품·건기식 OEM 초도 원가 계산기. One offline HTML file: unit cost, net margin, break-even units, first-order cash and three scenarios. |
| `robots.txt` | Allows crawling and points to the sitemap. |
| `sitemap.xml` | The three pages above. |
| `.nojekyll` | Lets GitHub Pages serve every file as it is. |

No build step: upload the files and GitHub Pages serves them from `main` / `(root)`.

---

## What each tool does

### UK Sole Trader Tax Calculator 2026/27 & 2027/28

- Choose the 2026/27 or 2027/28 tax year.
- Enter turnover and allowable expenses, or tick the box to deduct the £1,000 trading allowance instead.
- See an estimate of Income Tax (20% / 40% / 45%), Class 4 National Insurance (6% then 2%) and Class 2.
- See the Personal Allowance taper above £100,000, payments on account, what to set aside each month, and what is left after tax.
- Find your Making Tax Digital start date from turnover, and count down to the next quarterly update: 7 August, 7 November, 7 February, 7 May.

It assumes self-employment is your only taxable income and uses the England, Wales and Northern Ireland rates. Scotland has different Income Tax bands. It does not cover dividends, savings, property income, student loans, pension contributions or Capital Gains Tax.

### 화장품·건기식 OEM 초도 원가 계산기

- Enter MOQ, container and fill costs, packaging, other variable costs, fixed costs, target price and channel fee rate.
- Get the true unit cost, net margin per unit, break-even sales quantity and total cash needed for the first order.
- Compare conservative, standard and optimistic scenarios.
- Channel presets: Smart Store (영세 / 일반), Coupang Marketplace (뷰티 / 식품), own store with Toss Payments, or a custom rate.

The model leaves out VAT returns, input tax deduction, Coupang monthly service fees and free-shipping costs. Actual costs and fee rates depend on the manufacturer and channel contract.

---

## Workbooks and checklists

The calculators and CSV files are free. The workbooks from the same desk are paid products:

- UK Self-Employed Tax Tracker ($6.99 · 30-day refund): Google Sheets and Excel workbook, seven tabs, 55-page quick-start guide, 2026/27 mileage rates. [Gumroad](https://yosephine88.gumroad.com/l/uk-self-employed-tax-tracker) · [Whop](https://whop.com/onilab/uk-self-employed-tax-tracker/)
- Free: [UK Self Assessment Checklist 2025/26](https://yosephine88.gumroad.com/l/uk-self-assessment-checklist) (enter 0 at checkout).
- [UK Money, Tax & Gifting Bundle](https://yosephine88.gumroad.com/l/uk-money-tax-gifting-bundle) ($17.99).
- [Side Hustle, Reset & UK Tax Money Bundle](https://yosephine88.gumroad.com/l/side-hustle-reset-uk-tax-bundle) ($18.99).
- All workbooks: https://yosephine88.gumroad.com/

---

## GitHub repository settings

- **Description:** Free UK sole trader tax calculator and Making Tax Digital 2026/27 & 2027/28 checklist, plus a Korean OEM first-order cost calculator. Offline HTML, no sign-up.
- **Website:** https://onilab-tools.github.io/
- **Topics:** `uk-tax`, `making-tax-digital`, `mtd`, `self-employed`, `sole-trader`, `hmrc`, `tax-calculator`, `self-assessment`, `tax-deadlines`, `uk-tax-calculator`, `oem`, `cost-calculator`, `cosmetics`, `supplements`, `korean`, `github-pages`, `static-site`, `finance-tools`, `onilab`

---

## 한국어 소개

Onilab Tools는 브라우저에서 바로 쓰는 무료 도구 모음입니다. 회원가입과 추적 스크립트 없이, 각 도구가 HTML 파일 하나로 동작합니다.

- **허브:** https://onilab-tools.github.io/
- **화장품·건기식 OEM 초도 원가 계산기:** https://onilab-tools.github.io/oem-calc/ — MOQ, 부자재·충진·포장 단가, 고정비, 판매가, 채널 수수료로 개당 진짜 원가, 개당 순마진, 손익분기 판매 수량, 초도 필요 자금을 계산합니다.
- **영문 UK 세무 계산기:** https://onilab-tools.github.io/uk-tax/ — 영국 프리랜서(sole trader)의 2026/27·2027/28 소득세, Class 4 국민보험, Making Tax Digital 시작 시점과 분기 마감일을 계산합니다.
- **무료 CSV 2종:** 마감일 28행, 경비 체크리스트 89행.

수수료율은 2026년 12월 27일 스마트스토어 고객센터, 쿠팡 마켓플레이스 수수료표, 토스페이먼츠 이용요금 안내에서 확인한 공개 값입니다. 부가세 신고·매입세액 공제·플랫폼 월 이용료·무료배송 비용은 반영하지 않았으며, 실제 단가와 수수료는 제조사와 채널 계약 조건에 따라 달라집니다.

---

## Disclaimer

**Not tax, legal or medical advice.**

These pages are general information and planning tools, not tax, legal, accounting or health advice. UK rates, thresholds and deadlines can change; check GOV.UK or ask an accountant before you file. Korean OEM fee rates depend on seller grade, category and contract, and supplement (건강기능식품) registration, labelling and health claims are not covered. Actual production costs and fee rates depend on the manufacturer and channel contract.

## Licence

MIT for the UK tax calculator (see `uk-tax/LICENSE`). The calculator pages and CSV files may be shared with a link to https://onilab-tools.github.io/.
