# GYMCREST · सहा roles चा audit

29 डिसेंबर 2026 · स्थानिक बदलांसह base `3f29afa` · [चाचणी नोंद](evidence/audit-3f29afa.txt)

**निर्णय** — खालील निकाल स्थानिक Next production build, Supabase Auth, PostgreSQL व Chromium मधील synthetic accounts साठी आहेत. Desk 2 वर Owner ने नोंदणी, refresh, नाव व क्रमांक शोध आणि Active status तपासल्याचे सांगितले. त्या session मधील duplicate चाचणी पुढे ढकलली आहे. या audit मध्ये hosted किंवा production sign-off दिलेला नाही.

[जुन्या matrix](ROLE_FEATURE_MATRIX.md) मधले क्रमांक संदर्भासाठी ठेवले आहेत. **Verified** म्हणजे त्या ओळीतली नेमकी कृती स्थानिक चाचणीत पास झाली. **Partial** मध्ये अपुरा पुरावा स्पष्ट केला आहे. **Pending** म्हणजे सुविधा किंवा पडताळणी बाकी. **Deferred** सध्याच्या निर्णयाबाहेर आहे. एका role चा निकाल दुसऱ्याला लागू केलेला नाही.

**पुनर्तपासणी** — 11 उघड्या नोंदींपैकी 5 स्थानिक चाचण्यांत पूर्ण. 5 Partial आणि 1 Pending. वेगवेगळ्या व्याप्तीच्या नोंदींवरून completion टक्केवारी काढलेली नाही.

## Super Admin

|ID|स्थानिक निकाल|पुरावा|
|---|---|---|
|02, 05|Verified · MFA व grant revocation|check_revocation.mjs मध्ये database grant काढल्यावर refresh केल्यास Overview मधील नोंदी हटल्या. test_auth.py मध्ये सहा invitation audit entries तपासल्या.|
|05|Verified · directory, search, suspension, restore आणि grant revocation|test_gyms.py व platform_gyms.sql. स्वतंत्र फेरीत नेमके एक suspension आणि एक restore. आधीची billing नोंद तशीच राहिली.|
|08, 09|Verified · subscription filters, catalog व किंमत बदलाचा preview|test_pricing.py. रुपये ते पैसे, cancellation, intercepted 409 आणि दुबार click वर एक request. प्रत्यक्ष plan प्रकाशित केला नाही.|
|43|Verified · email capacity, audit detail व account logout|test_monitor.py. mail_capacity शी SQL तुलना, write denial व दुसऱ्या tab मधील access बंद.|
|06|Verified · Sales search, trial link, demo, lost आणि paid ला नकार|test_sales.py, sales_queue.sql, trial_eligibility.sql. Concurrent suspension व expired trial दोन्ही 409, चुकीची link किंवा activity तयार झाली नाही.|
|07|Verified · inbox, reply, close, read-only history|test_support.py. पुन्हा close किंवा बंद ticket वर reply 409. MFA पूर्वी व grant काढल्यानंतर access बंद.|
|05, 07|Verified · audit आणि ticket शोध, filters, pagination व history|test_records.py, platform_records.sql. तीन स्वतंत्र 36-row histories वर uniqueness.|
|08|Verified · Overview metrics आणि retry|Dashboard वरील gyms, open tickets आणि sales summary SQL शी जुळले. स्वतंत्र 503 व 429 simulation नंतर recovery पास.|
|08|Partial · platform metrics|subscription_filters.sql. सगळ्या hosted plans व platform analytics च्या रकमांची प्रत्यक्ष reconciliation बाकी.|

## Gym Owner

|ID|स्थानिक निकाल|UI → API आणि DB पुरावा|
|---|---|---|
|34, 33|Verified · Today आणि CRM नसलेली branch, reports|check_owner_shell.mjs today व noCRM. test_finance.py मध्ये gross 250000, refunds 30000, net 220000, expenses 80000 आणि dues 50000 पैसे यांची dashboard व ledger शी पडताळणी.|
|12, 13|Verified · directory paging, filtered export आणि preview बदलल्यावर जुना import रोखणे|directory stage, members → member_previews. test_members.py मध्ये एकच slot शिल्लक असताना दोन requests पैकी एकच यशस्वी.|
|12|Pending · Desk 2 duplicate registration|Local check_members.mjs मध्ये नवीन नाव व फोनसह M-001 पुन्हा दिल्यावर “Member number already in use” दिसले. Reload नंतर मूळ सदस्य कायम. Desk 2 वर M-1001 तपासणे बाकी.|
|14, 15, 21|Verified · plan तयार करणे, membership बदल, freeze, resume, attendance आणि checkout|operations stage, contracts व attendance, test_contracts.py आणि test_attendance.py|
|16, 19|Verified · split receipt, retry, खर्च आणि period close|finance stage. SQL मध्ये ₹300.25 चे एक payment व त्याच रकमेच्या दोन allocations, branches.closed_before तपासले.|
|18, 20|Verified · refund, adjustment आणि credit|check_members.mjs मध्ये ₹100 refund नंतर ₹100 कपात करून बाकी शून्य. test_owner_shell.py credit मध्ये ₹100 ची एक credit नोंद व शून्य payments. GST invoice उपलब्ध नाही. तो या निकालात समाविष्ट नाही.|
|10, 11, 35|Verified · staff, दोन शाखांच्या वेळा, trainer बदल आणि एकाच gym नावाच्या समांतर सुधारणा|administration व go9-fixes. एक 200 व एक 409, दोन्ही शाखांत जिंकलेले नाव.|
|23, 24, 26, 27|Verified · draft, publish, वेगळा private draft, enquiry, trial व conversion|go7 मधील growth stage. SQL मध्ये leads.converted_member, trial_at आणि GO701 सदस्याची एकच जुळणारी नोंद. जुनी Missing नोंद Owner साठी कालबाह्य.|
|07, 30|Verified · expired subscription, export, support व suspension|test_owner_shell.py go8 ने एक बंद ticket व तीन messages तपासले. Suspension नंतर login, support, subscription व export साठी HTTP 404.|
|02|Verified · password recovery|go9-fixes, स्थानिक Mailpit, MFA गहाळ असताना नकार, OTP reuse नकार, जुना password आणि session नाकारले.|
|32|Partial · reminders, consent, unsubscribe, retry व bounce|go7 आणि test_engagement.py. Mailpit वापरले. ग्राहकाच्या वास्तविक inbox मधील delivery तपासलेली नाही.|

## Manager

|ID|स्थानिक निकाल|UI → API आणि DB पुरावा|
|---|---|---|
|34, 33|Verified · Today, renewal paging, branch बदल व reports उघडणे|check_owner_shell.mjs मधील manager, dashboard manager view, test_reports.py. प्रत्येक report ची स्वतंत्र reconciliation बाकी.|
|10, 11, 35|Verified · वेळ बदलणे आणि trainer नेमणे. Invite लपवलेले, settings restricted.|Staff & hours → deskAdmin व fitness → branches व trainer_assignments|
|12, 14, 21, 19|Verified · member, plan आणि eligibility lookup, ledger. Branch download, plan creation व New expense controls अनुपस्थित.|manager browser stage आणि test_finance.py मध्ये ledger projection. UI मधील hidden control स्वतःहून server denial सिद्ध करत नाही.|
|23, 26|Verified · Manager draft व follow-up|Manager-only account मधून draft save केला. Reload नंतर headline कायम व publish बटण अनुपस्थित. Contact note आणि पुढच्या follow-up ची एक SQL नोंद.|

## Receptionist

|ID|स्थानिक निकाल|पुरावा|
|---|---|---|
|34, 12, 21|Verified · Front desk शोध, check-in, दुबार check-in बटण निष्क्रिय, branch बदलल्यावर जुनी माहिती हटते|scripts/check_owner_shell.mjs reception आणि receptionBasic, test_attendance.py|
|14, 16|Verified · renewal ते invoice व receipt, retry|reception browser stage, contracts व finance, test_finance.py मध्ये paid event आणि payment allocation checks|
|17, 19|Verified · branch summary व expenses मिळत नाहीत|test_finance.py मध्ये restricted ledger. प्रत्येक privileged mutation च्या browser denial चा दावा नाही.|
|26, 27|Verified · Receptionist trial conversion|Reception-only account ने contact, trial व नोंदणी पूर्ण केली. Reload नंतर status कायम. SQL मध्ये R201 ला एकच trial lead जोडला होता.|

## Trainer

|ID|स्थानिक निकाल|पुरावा|
|---|---|---|
|35|Verified · assigned roster, दुसऱ्या trainer कडे बदलल्यावर 403, desk प्रतिबंध|test_owner_shell.py coach, check_coach.mjs, test_fitness.py|
|36, 37|Verified · workout व nutrition प्रकाशन|fitness_plans मध्ये दोन publications, browser मधून publish|
|38, 39|Verified · session, measurement, conflict 409 आणि private note|दोन entries व एक private note SQL मध्ये. 320, 390 व 1440 px वर दोन्ही themes आणि axe checks.|

## Member

|ID|स्थानिक निकाल|पुरावा|
|---|---|---|
|22|Verified · QR rotation, चुकीची शाखा, replay, expiry, manual check-in race|test_auth.py व check_portal.mjs. एक 200 व एक 409 आणि एकच open visit. Chromium मध्ये simulated camera वापरला. प्रत्यक्ष फोनचा camera तपासलेला नाही.|
|28, 36, 37, 38, 39|Verified · दोन वेगवेगळ्या Member accounts मध्ये Home व Fitness, प्रकाशित workout, nutrition व progress|check_member_home.mjs व fitness_http.py. खाजगी note व draft लपलेले. Account बदलल्यावर मागील माहिती नाही. Logout नंतर cache रिकामा.|
|28|Verified · pass, receipt, refund, account switch, offline व worker scope|check_portal.mjs व test_portal.py. जुनी link, archive, revoke आणि expiry तपासले.|
|29, 32|Verified · Member व Owner consent वेगळे, session checks|test_auth.py, emailCenter व test_engagement.py. Mailpit पर्यंतचा पुरावा.|

## वेगवेगळ्या roles मधील व्यवहार

|ID|स्थानिक निकाल|पुरावा|
|---|---|---|
|12, 14, 16|Verified · Owner, Reception आणि Manager कडून नोंदणी ते invoice|scripts/core_http.py मधील verify_registration. प्रत्येक account वर create नंतर saved=1, contract start आणि invoice total 10000 पैसे. ही HTTP चाचणी आहे. तिन्ही roles वर पूर्ण UI flow चा दावा नाही.|
|12, 13|Verified · member add, edit, archive, restore आणि CSV/XLSX|check_members.mjs व core_http.py. Duplicate import preview मध्ये “Member number already in use”. 1000 rows export यशस्वी, 1001 नाकारले.|
|17, 18|Verified · Owner partial आणि final receipts, refund, adjustment, expense. Reception period close 403|check_members.mjs, core_http.py आणि test_finance.py. प्रत्यक्ष provider settlement समाविष्ट नाही.|
|02, 03|Verified · invitation binding, replay व live revocation|test_auth.py आणि branch_access.py. दुसऱ्या शाखेसाठी Owner चे 68 व Manager, Reception, Trainer आणि Member चे प्रत्येकी 64 HTTP नकार तपासले.|

## प्रवेश, onboarding आणि role बदल

|ID|स्थिती व तपासलेली कृती|पुरावा आणि मर्यादा|
|---|---|---|
|01, 04|Partial · Owner setup ते gym login|स्थानिक Mailpit मध्ये email verification, expired OTP, resend, MFA, draft resume, trial आणि पहिली manual membership पास. Hosted mailbox आणि signup चाचणी बाकी.|
|02|Verified · एकाच session मध्ये branch A वर Owner आणि B वर Reception. B वर settings बंद. Grant काढल्यावर B create 403, A चालू. Trial संपल्यावर दोन्ही बंद.|scripts/test_owner_shell.py ru5, tests/db/branch_matrix.sql व revocation.sql. SQL मध्ये फक्त अधिकृत नोंद राहिली.|
|03|Verified · Trainer invitation आणि assignment नंतरच roster|scripts/check_coach.mjs, trainer_assignments व branch_grants. सर्व hosted invite links चा निकाल यातून गृहीत धरलेला नाही.|
|25|Partial · marketing ते lead|check_marketing.mjs मधून demo, consent, duplicate व throttle तपासले. SQL मध्ये qualified lead मिळाला. प्रत्यक्ष ग्राहकाचा विक्री प्रवास बाकी.|

## Login चाचण्या, गोपनीयता आणि पुढे ढकललेली कामे

|ID|स्थिती|व्याप्ती|
|---|---|---|
|02, 34|Verified · कायमचे login tests|Gym session auto-resume, 503 नंतर manual retry व logout पास. मूळ test_auth.py ru5 आणि test_owner_shell.py go8 workspace मधून पास.|
|31|Deferred|Razorpay, settlement, webhooks आणि provider reversal वर काम केलेले नाही. Manual ledger tests स्वतंत्र आहेत.|
|40|Partial · वैयक्तिक माहिती दुरुस्ती|test_portal.py मध्ये linked profile चे नाव बदलून त्याच सदस्याकडून पुन्हा वाचले. इतर 98 नावे कायम आणि एक audit entry. [मंजूर manual प्रक्रिया](PHASE_I_DECISIONS.md) प्रत्यक्ष अर्जावर चालवलेली नाही.|
|41, 42|Deferred|AI, wearables, PT booking व commission यांचा या audit मध्ये release निकष म्हणून वापर केलेला नाही.|

## चाचणी कशी वाचावी

- `pnpm test` मध्ये 35 files आणि 408 test cases पास झाले. Lint, typecheck आणि build पास. Playwright च्या पहिल्या फेरीत 18 navigation tests skip झाले. Local runtime आणि `NAV_GYM=demo-pulse.localhost` सह दुसऱ्या फेरीत सर्व 46 पास. दोन्ही फेऱ्यांची बेरीज केलेली नाही.
- [Navigation](../tests/e2e/navigation.spec.ts) मध्ये काही API responses mock आहेत. त्यातून permissions किंवा database बदल ठरवलेले नाहीत. [Owner व staff](../scripts/test_owner_shell.py), [Auth](../scripts/test_auth.py) आणि [branch](../tests/db/branch_matrix.sql) या चाचण्या स्थानिक सेवांवर चालतात.
- Gym host वर cookie असल्यास आपोआप session तपासले जाते. Accounts host वरील manual resume तसाच ठेवला आहे. आधीच्या तात्पुरत्या चाचण्यांनंतर आता repository मधील scripts दुरुस्त करून चालवल्या आहेत.

- Super Admin count चाचण्यांदरम्यान इतर स्थानिक gym fixtures तयार आणि काढले जात होते. Directory मध्ये 33 व 31 ऐवजी 32 व 30, subscriptions मध्ये 8 व 4 ऐवजी 9 व 5 दिसले. इतर fixtures बंद झाल्यावर दोन्ही मूळ scripts पास झाल्या. एकाच database वर global counts तपासताना या suites क्रमाने चालवाव्यात. बदलाचे अचूक कारण स्वतंत्रपणे सिद्ध झालेले नाही.

- तात्पुरत्या संयुक्त चाचणीच्या पहिल्या फेरीत Retry sales नंतर panel दिसला नाही. पुढच्या फेरीत Overview तपासताना HTTP 429 दिसला. त्यावेळी एका local bucket मध्ये 121 hits होते. [Access](../server/access.ts#L229) मध्ये प्रति action एकाच loopback IP साठी 120 requests ची मर्यादा आहे. तोच bucket असल्याचे निश्चित झालेले नाही. पुढच्या फेरीत ही मर्यादा न बदलता retry पास झाला. चाचणीने स्वतः तयार केलेले 503 व 429 वेगळे आहेत.

- Setup मध्ये light theme लावताना primary बटणाचा contrast 3.96:1 झाला. मजकूर आणि पार्श्वभूमी आता एकाच वेळी बदलतात. 320, 390, 768 व 1440 px वर light आणि dark चाचण्या पास. Accounts वरून gym कडे परत आल्यावर manual resume वापरून expired subscription उघडली. Backup authenticator आणि trial retry पास झाले.
