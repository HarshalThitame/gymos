# GYMCREST · Role-wise UI Master Plan

27 डिसेंबर 2026 · RU-0 · स्रोत `origin/main 9733f5e` · चार भूमिकांचे नियोजन

## निर्णय

पहिला प्रस्ताव **RU-1 Manager**. सध्याच्या desk मधील branch निवड, roster, reports आणि assignment controls वापरून Manager चा दिवस एका स्क्रीनवर आणायचा. त्याच branch निवडीचा उपयोग पुढे Reception ला होईल. Trainer साठी स्वतंत्र प्रवेश हवा. Member साठी विद्यमान portal वाढवायचा. खालील नवीन routes आणि रचना प्रस्तावित आहेत. या टप्प्यात UI मंजूर किंवा deploy केलेला नाही.

तपासणीमध्ये application, components, features, lib, server आणि migrations यांची source आवृत्ती main शी जुळली. [जुना role matrix](ROLE_FEATURE_MATRIX.md) मधील क्रमांक संदर्भासाठी आहेत. Trainer V2 च्या जुन्या नोंदीपेक्षा [Phase D](PHASE_D_VERIFICATION.md), [dashboard contracts](PHASE_G_VERIFICATION.md) आणि सध्याचे grants वापरावेत.

**स्थितीचा अर्थ** — Partial म्हणजे काही UI आहे आणि role-specific काम बाकी आहे. Missing म्हणजे संबंधित user flow चा UI सापडला नाही. Unverified म्हणजे screen असून त्या role चा संपूर्ण browser पुरावा नाही. Complete साठी प्रत्यक्ष browser, API आणि database पुरावा हवा. Broken साठी पुन्हा दाखवता येणारे अपयश आवश्यक आहे.

## आजचा प्रवेश आणि प्रस्तावित बदल

|भूमिका|सध्याचा प्रवेश|प्रस्तावित पहिली स्क्रीन|
|---|---|---|
|Manager|/desk/overview मध्ये non-owner ला reports मिळतात|त्याच route वर शाखेचा आढावा, आजची कामे आणि कर्मचारी|
|Receptionist|directory असल्यास shared shortcuts. Overview साठी reports आवश्यक|/desk/front-desk वर शोध, check-in आणि renewals. Reports ची अट लावू नये|
|Trainer|स्वतंत्र trainer grant desk च्या groupGrants मधून गाळला जातो. /trainers हे सार्वजनिक पान आहे|/coach वर माझे सदस्य, आजचे नियोजन आणि अपूर्ण drafts|
|Member|/me/pass, scan, attendance, receipts, preferences|/me/home आणि /me/fitness जोडावेत. विद्यमान pass आणि QR links कायम ठेवावेत|

प्रवेशाचा पुरावा — [login shortcuts](../app/login/login.tsx), [desk access](../components/ui/desk-access.ts), [Overview](../features/analytics/desk.tsx), [public trainers](../app/trainers/page.tsx), [Member portal](../features/member-portal/portal.tsx). Trainer साठी फक्त directory ची अट काढल्यास अनावश्यक desk links उघडतील. स्वतंत्र role selection आणि server-verified branch grant वापरावा.

## Screen ते data नकाशा

सर्व actions [POST /api/access](../server/access.ts) वापरतात. Dashboard साठी view, branch आणि पर्यायी range किंवा cursor वापरावेत. बाकी branch actions मध्ये command.op वापरावा. portal स्वतः session वरून सदस्य शोधतो. खाली चाचणीचे संदर्भ दिले आहेत. सर्व scripts या टप्प्यात चालवलेल्या नाहीत.

|ID व स्थिती|UI आणि अपेक्षित परिणाम|Action → data / SQL|मर्यादा आणि चाचणी|
|---|---|---|---|
|M1 Partial|Overview वर उपस्थिती, संपणाऱ्या memberships, थकबाकी, renewal queue|dashboard manager → gymos.dashboard, days, metrics, rows, next|फक्त निवडलेली branch. OwnerToday कायम. tests/dashboard.test.ts, tests/db/branch_matrix.sql|
|M2 Partial|Staff मध्ये roster, branch hours व trainer बदल|deskAdmin staff/hours, fitness assignment/assign/end → branch_grants, trainer_assignments|निमंत्रण व grant removal Owner कडे. जुन्या assignment ची write नाकारली पाहिजे. scripts/test_fitness.py|
|M3 Unverified|Members, memberships, attendance, receipts, reports या shared screens वरून संबंधित नोंद उघडणे|members, contracts, attendance, finance, reports → members, शाखेचे contracts आणि ledger|Owner-only refund, credit, expense detail, period close आणि export लपवणे व API denial. scripts/test_finance.py, scripts/test_reports.py|
|M4 Unverified|Leads follow-up, trial booking आणि website draft|leads, website → CRM व gym_websites.draft|entitlement आणि branch आवश्यक. Publish अधिकार स्वतंत्र. scripts/test_engagement.py, scripts/test_website.py|
|R1 Missing|शोधाला पहिला क्रम, renewals व बाकी follow-ups|dashboard reception → rows, next, metrics.followupsDue|CRM बंद असेल तर null ला शून्य दाखवू नये. आर्थिक totals नाहीत. tests/dashboard.test.ts|
|R2 Partial|नाव किंवा क्रमांक शोध → pass तपासणी → check-in किंवा checkout|members list, attendance list/manual/checkout → directory व visits|expired, duplicate, चुकीची branch आणि override denial. scripts/test_members.py, scripts/test_auth.py|
|R3 Partial|Membership सुरू करणे, देय रक्कम, पावती आणि पुढचा follow-up|contracts start, finance issue/receive, leads → सदस्याची नोंद आणि receipt|चुकीच्या शाखेची नोंद उघडू नये. Submit नंतर timeout झाल्यास स्थिती पुन्हा वाचावी. scripts/test_contracts.py, scripts/test_finance.py|
|T1 Missing|Coach home व assigned roster|dashboard trainer, fitness roster → assignment IDs, member numbers, dates, drafts|फक्त सक्रिय assignment. संपूर्ण directory नको. scripts/fitness_http.py|
|T2 Missing|निवडलेल्या सदस्यासाठी workout व nutrition draft, preview आणि publish|fitness library/exercise/workout/nutrition → exercises, fitness_plans, workout_items|member, assignment, revision, effective आणि publish पाठवणे. जुनी revision जपून conflict दाखवणे. scripts/test_fitness.py|
|T3 Missing|सत्राची नोंद, मोजमाप, प्रगती आणि स्वतंत्र private notes|fitness history/log/measure/notes/note → fitness_entries, trainer_notes|नोट फक्त तिच्या अधिकृत trainer ला. assignment संपल्यावर उघडलेला तपशीलही हटवणे. scripts/fitness_http.py|
|U1 Partial|Home वर pass, उरलेले दिवस, dues, अलीकडील visits व receipts|dashboard member → pass, remainingDates, dues, rows. portal → session marker|फक्त स्वतःची active link. Dashboard वरून scan मंजूर करू नये. scripts/test_portal.py|
|U2 Unverified|Pass, scan, attendance, receipts आणि preferences चे विद्यमान UI|portal, attendance scan, preferences → member_portal, session marker|camera denied, stale marker, दुसरे खाते, logout नंतर cache. scripts/test_auth.py|
|U3 Missing|प्रकाशित workout, nutrition आणि progress|fitness mine → plans आणि trends|client कडून member ID घेऊ नये. इतर सदस्य, drafts, private notes वगळणे. scripts/fitness_http.py|

### सर्व screens साठी नियम

- Login नंतर session.grants मधून आधी branch, मग त्याच branch मधील भूमिका निवडावी. एकाच वापरकर्त्याचा A मधला Owner अधिकार B मधल्या Reception ला मिळता कामा नये. एकाच शाखेत दोन भूमिका असल्यास server चे एकत्रित grants आणि निवडलेल्या screen ची मर्यादा वेगळी तपासावी.
- शाखा बदलताना मागील requests रद्द कराव्यात, सूची, तपशील आणि cursor साफ करावेत. 401 ला पुन्हा login, 403 ला grants refresh, 409 ला नवीन revision तपासणे, 429 ला प्रतीक्षा आणि 5xx ला सुरक्षित retry द्यावा. रिकामी सूची व access denied वेगळे दाखवावेत.
- [Dashboard schema](../features/dashboard/schema.ts) मधील zone, asOf, INR-paise आणि next वापरावेत. पहिल्या 20 rows वरून एकूण संख्या मोजू नये. [Fitness schema](../features/fitness/schema.ts) मधील units व revision पाळावेत.
- Owner च्या मंजूर Today रचनेतील typography आणि रंग वापरावेत. 390 px वर मुख्य कृती प्रथम, 1440 px वर सूची आणि निवडलेला तपशील. 320 px, keyboard, focus, light/dark, लांब नावे आणि रिकाम्या स्थिती तपासाव्यात.

## पुढील टप्पे आणि पुरावे

1. **RU-1 Manager** — आधी 390/1440 चे design review. Branch बदल, expiring list, staff hours आणि assignment दाखवावेत. Owner + Manager आणि स्वतंत्र Manager दोन्ही तपासावेत.
2. **RU-2 Reception** — शोध ते check-in आणि renewal ते receipt हे दोन पूर्ण प्रवाह. Reports अधिकार नसतानाही काम पूर्ण झाले पाहिजे.
3. **RU-3 Trainer** — invite स्वीकारणे, roster, draft, publish, notes आणि reassignment. जुन्या trainer च्या खुल्या session मधून पुढची write नाकारावी.
4. **RU-4 Member** — दोन स्वतंत्र members वापरून pass, camera, receipt, preferences, published plan आणि progress तपासावे.
5. **RU-5 संयुक्त पडताळणी** — दोन gyms, प्रत्येकी दोन शाखा, मिश्र roles, expired trial आणि grant removal. UI screenshot, HTTP परिणाम, SQL बदल किंवा denial, तसेच जुने Owner आणि Admin regression checks नोंदवावेत. उरलेली त्रुटी स्पष्ट ठेवावी.

प्रत्येक टप्प्यात आधी स्थानिक synthetic data वापरावा. API मध्ये माहिती नसेल तर अचूक gap नोंदवावा. नवीन permission, migration, production बदल आणि Razorpay या आराखड्यात समाविष्ट नाहीत.

## RU-0 पडताळणी

[ताजे unit results](evidence/role-ui/ru0.txt) · [GO-9 पूर्वीचे HTTP पुरावे](evidence/go9/owner.txt) · [Branch navigation tests](../tests/desk-access.test.ts) · [Trainer–Member assertions](../scripts/fitness_http.py).

RU-0 मध्ये source review आणि सहा unit suites चालवल्या. GO-9 मधील foreign-branch denial आणि private-note isolation हे जुने API पुरावे आहेत. चारही भूमिकांचे live browser flows आणि नवीन SQL चाचण्या बाकी आहेत.

### 28 December 2026 · RU-1 Manager design review

[Manager Today preview](../design/manager/Manager.html) uses synthetic branch data. Three branch states, theme switching, renewal detail and horizontal fit checked at 320, 390 and 1440 px with Chromium using node design/manager/check.mjs. No API integration or release. Staff hours and assignment flows remain outside this first-screen preview.

### 28 December 2026 · RU-1 local implementation

[Manager Today](RU1.md) uses the existing dashboard and membership APIs. Manager, mixed-role overview and local Auth browser checks passed. No migration, push or deployment.

## RU-2 Reception · 28 December 2026

[Reception Front desk](RU2.md) passed local search, eligibility, entry, exit, renewal, invoice and receipt checks without Reports. The lost-response test verified one payment after explicit retry. No schema change, push or deployment.

## RU-3 Trainer · 28 December 2026

[Coach workspace](RU3.md) passed local invite acceptance, active roster, workout and nutrition publication, logs, measurements, private notes and stale revision checks. Reassignment denied the former trainer’s open-tab write and cleared the detail. Manager and Reception regressions passed. No migration, push or deployment. RU-4 remains pending.

## RU-4 Member · 28 December 2026

[Member Home and Fitness](RU4.md) passed two-account local verification for membership, receipts, visits, preferences, simulated camera scan, published plans, progress, stale session markers and logout. No migration, push or deployment. RU-5 remains pending.

## RU-5 Joint verification · 28 December 2026

[Combined role verification](RU5.md) passed locally across 20 database identities in two gyms, 324 foreign-branch HTTP denials, mixed grants, elapsed trial and revocation. Owner and Admin regressions passed after the documented reruns. Role UI phases RU-1 through RU-5 are complete locally. No hosted sign-off, migration, push or deployment.
