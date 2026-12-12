# Pal Electrical Plumbing and Hardware — Complete Chat & Project Plan

**Date:** 12 December 2026  
**Chat:** Plan a new project (Rohan + Jimmy)  
**Project type:** Website / web app (online store)

---

## 1. How the chat started

Rohan said he is starting a new project and wants help planning it. He chose: **website / web app**.

Rohan then explained the idea:

> I have a physical store in Mumbai, Andheri East. I want to expand it online as technologies are growing. Customers should order products online and we will send them the product.
>
> **Customer side:** The customer will see all the products in our shop, select a product, add to cart, and hit buy. When buy is clicked, the order will be placed. Then the customer will receive a call, and on the call admin will ask them to make payment and discuss all delivery details. The customer will see products with image, price, and all details like size and other stuff.
>
> **Admin side:** As admin I will control the customer side. I will add all products, their price, image, and all that. I can create a product, edit it, delete it. When a customer orders something, I will get an alert that an order is placed, and I will get their number and address with all the products. I can add products, remove products, edit products, add sales and offers to products.

Jimmy summarized the first plan: customer side (products, search/categories, product page, cart, buy with name/mobile/address, no login needed, "order placed, we will call you"), admin side (login, add/edit/delete products, sale price, new-order alert with sound, order status, dashboard), and MERN stack, mobile-friendly. Jimmy asked: store name, what products, delivery area.

Rohan answered:

> Pal Electrical Plumbing and Hardware. Electronics and hardware and plumbing. Only in Andheri and nearby Andheri, but don't keep a fixed location radius — let people across the world order. Just when someone is ordering from other than Andheri, don't give us an alert, just add it to requests or something like that, add them to least priority.
>
> Now ask me questions about the project so we have a nice plan before we start.

From there, Jimmy asked questions in rounds and Rohan answered them. Total: **73 numbered points**, explained in detail in section 4 below.

---

## 2. Foundation (agreed before the 73 points)

- **Store:** Pal Electrical Plumbing and Hardware — physical shop in Andheri East, Mumbai, expanding online.
- **Customer side:** See all products with image, price, size/details → add to cart → Buy places the order. **No online payment.** Admin then calls the customer for payment and delivery details.
- **Admin side:** Rohan controls everything — create/edit/delete products, price, images, sales/offers. On a new order he gets an alert with customer number, address, and ordered products.
- **Delivery priority logic:** No fixed radius block. Anyone anywhere in the world can order. Orders from Andheri + nearby alert the admin immediately. Orders from outside go silently to a low-priority **Requests** list with no alert.
- **Stack planned:** MERN (MongoDB, Express, React, Node.js), mobile-friendly, GitHub for code, hosting most probably Vercel, domain to be decided later.

### Shop details (for the website)

- **Name:** Pal Electrical Plumbing and Hardware
- **Address:** Baul Pal's Chawl, Mahakali Caves Rd, opposite Model Town, MMRDA Colony, Jogeshwari East / Andheri East border, Mumbai, Maharashtra 400093
- **Coordinates:** 19.133737524764538, 72.86980060174882
- **Hours:** Mon–Sun, 8:30 AM – 10:00 PM
- **Phone / WhatsApp:** 9833247309 and 8104457588 (both numbers for call and WhatsApp)
- **Services:** Electrical sales, plumbing items, hardware/carpenter items, motor rewinding, house wiring

---

## 3. How the discussion went, round by round

### Round 1 — Questions 1–10 (products, orders, website)
Jimmy asked about categories, product details, stock display, number of products/photos, minimum order/delivery charge, payment method, timing/same-day delivery, nearby areas, logo/colours, and alert type (panel vs WhatsApp).

Rohan answered 1–4 first: Electricals; dynamic per-product variables (bulb = watt + price, pipe = size + material quality + price); no inventory at all; approx 1000 products, heavily optimized.

Jimmy confirmed the dynamic-fields/no-inventory/optimization design and asked two confirmations (only Electricals or also Plumbing/Hardware; variant selection changes price) plus questions 5–10 again.

Rohan answered: all — plumbing too; every variant different price like Meesho/Flipkart; delivery fee told on call; payment decided on phone call; same-day delivery; nearby areas yes (all mentioned); he has a logo; and asked — if we add WhatsApp, do we have to pay for that?

Jimmy explained WhatsApp costs: (1) free customer "Send order on WhatsApp" button, (2) automatic WhatsApp API alerts are paid — utility/order messages in India about ₹0.115 + GST per message, plus provider monthly plan/setup charged separately, (3) free automatic alert via admin panel sound + email/Telegram. Jimmy suggested starting free (1 + 3) and adding paid API later. **Rohan chose: "Start free: panel alert + WhatsApp button"** and asked for more questions.

### Round 2 — Questions 11–20 (categories, brands, photos, checkout, login, offers, admin, homepage, domain)
Rohan answered: yes subcategories admin-managed for easy finding; brand shown + filterable + brand as variant with different price; multiple photos; both manual and bulk product adding; checkout "current location" with location-permission popup like Flipkart/Meesho; no login required but logged-in users get saved location/number/details; dummy price struck-through with real price below like Flipkart, optional per product; admin only Rohan with multiple devices seeing everything; homepage as simple as possible copying Meesho — hamburger menu, brand logo, search bar, cart button, nothing else; domain later, most probably Vercel hosting, GitHub yes.

### Round 3 — Questions 21–28 (login method, bottom bar, filters, tracking, order steps, bulk, hide/featured, language)
Rohan answered: Google login or mobile number, no OTP, just register; no bottom bar; filters yes but small button opening sort options without restricting product view; no order tracking, just a number to call for status; admin order steps OK; bulk Excel OK; hide/show + featured yes; languages English, Hindi, Marathi.

### Round 4 — Questions 29–38 (mobile login/password, language UI, shop details, product page, wishlist, rating, banners, fake orders, dashboard, export)
Rohan answered: registration asks mobile number + password stored in DB, don't hash the password; language option for both customer and admin, very small line below header on startup, disappears after selection; shop details on the app, numbers 9833247309 and 8104457588; product page — "you suggest"; no wishlist/favourites; rating only at very bottom of footer, never prompted anywhere (ruins user experience); one optional banner below search/language, only visible if set from admin, image or video; no order limit, let users order as much as they want; dashboard — "you suggest", not cluttered and not too spaced; no order export/print.

Jimmy gave suggestions for product page (Add to Cart + Buy Now sticky bottom, quantity, related products, WhatsApp share) and dashboard (4 compact cards: New Orders, Pending, Requests, Today's Sales + latest orders + quick buttons), and corrected the password point: passwords should be hashed; hashing doesn't change login verification, but plain text would expose every customer's password if the DB leaked. Jimmy asked questions 39–48.

### Round 5 — Questions 39–48 (language scope, banner click, rating, WhatsApp/address, grid, variants, search, admin tools, alert, account)
Rohan answered (with a lightning-bolt reference image for the logo later): product page — nothing sticky at bottom, cart icon on top with small count badge; password — no, don't hash; auto-translate whole page, don't code 3 languages; banner click opens a detail page (e.g. Diwali scheme — buy this much, get waterpark picnic award), admin sets title + paragraph, editable; rating just for the website, stars + optional comment; both numbers for call/WhatsApp, full address/hours/coordinates/services from Google listing; 2 products per row; cheapest variant price yes, and every variant also gets its own separate card so users can search and find it; search suggestions + voice + typo-tolerant approximate results + debounce; admin tools yes; alert repeats until acknowledged; account page yes.

Jimmy confirmed fuzzy search understanding and was firm on passwords: plain-text storage won't be done; options are hashed password or Google-only login. Jimmy asked questions 49–58.

### Password discussion (resolved)
Rohan explained his reason: "I don't want hashed password because I as admin can login into everyone's account. If there is any issue I should be able to fix it from my phone."

Jimmy proposed the better solution: **hashed passwords + admin "Login as Customer" button** (one tap in admin = inside that customer's account from his phone, see saved address/orders/cart, fix anything, no password needed) + admin password reset + edit customer details directly. **Rohan accepted: "Yes, hashed password + Login as customer button."**

### Round 6 — Questions 49–53 (services, variant cards, translation, banner schedule, rating moderation)
Rohan answered: services yes, customer can call for any repair issue; Flipkart-style product page — opened product on top, below it small cards with image + description for other variants; brand/specs untranslated yes; banner scheduling yes + manual end option; admin can delete bad rating comments.

### Round 7 — Questions 54–63 (acknowledge, checkout fields, map pin, PWA, SEO, services, variant click, banners, rating page, service area)
Rohan answered: acknowledge stops alert on all devices yes; no alternate number/note; movable map pin yes; PWA yes; SEO yes; services = just the number to call, no list/form; variant card click changes main product like Flipkart; multiple banners allowed but optional; rating on a separate page linked from footer — give rating and see others' ratings; service/repair = just call.

### Round 8 — Questions 64–73 (feed, menu, cart saving, quantity, order buttons, requests expiry, sales report, images, theme, logo)
Rohan sent a lightning-bolt outline image and answered: mixed feed; menu — "you suggest"; cart saved yes; no maximum quantity; just 2 buttons Delivered/Cancelled, automatically adds price + products and saves in DB; requests auto-delete after 15 days; sales on another page with filters — day, date-to-date, month, year, all; image compress/square yes; just 1 colour theme, no changing option; logo — "you design": a circle, a smaller circle inside just next to it like a border, P in centre of circle, and a lightning over the circle under the letter — just the normal lightning line like the reference image, no actual/realistic lightning.

Rohan then said: "Don't ask me more questions, wait." Jimmy stopped and confirmed everything up to Q73 was noted.

Rohan then asked for a very detailed summary of everything discussed, then specifically: "I talked about 73 points, I want all of them explained in detail." Jimmy gave the full 73-point detailed explanation (section 4). Rohan then asked for an MD file of this complete chat — this document.

---

## 4. All 73 points explained in detail

1. **Categories** — Three main categories: **Electricals, Plumbing, and Hardware**. Rohan first said Electricals, then confirmed plumbing also; hardware is part of the shop name and products. Every product belongs to one of these.

2. **Dynamic product details** — No fixed fields for all products. While creating a product, admin manually adds its variables. Bulb gets watt rating + price; pipe gets size + material quality + price. Each product type carries only the details that matter for it.

3. **No inventory** — No stock maintenance at all. Not exact quantity, not even In Stock/Out of Stock, and not even for admin. If something is unavailable, that is handled on the call.

4. **Approx 1000 products, heavily optimized** — The site must stay fast with around 1000 products and their variants. Products load in parts, never all at once; images compressed and lazy-loaded; search indexed and debounced. Mobile performance is the priority.

5. **Delivery fee** — Delivery fee is applicable, but it is **not fixed or shown on the website**. Admin tells the customer the delivery charge on the phone call after the order is placed.

6. **Payment method** — No online payment gateway. Payment method is **decided on the phone call** between admin and customer — UPI, cash, or whatever both agree.

7. **Same-day delivery** — Delivery is same-day for the focus area. Shop timing (confirmed later) is **8:30 AM – 10:00 PM, open daily**.

8. **Nearby priority areas** — Andheri East, Andheri West, Jogeshwari, Vile Parle, Powai, Marol, and Sakinaka. Orders from these areas are priority and alert the admin. Orders from anywhere else in the world are accepted but go to low-priority Requests with no alert. There is no fixed radius blocking anyone.

9. **Logo and colours** — Rohan first said he has a logo. Later (point 73) he asked Jimmy to design it from his description. Website will have one fixed colour theme (point 72).

10. **Order alert** — Automatic WhatsApp API alerts are paid: per-message charge in India (utility/order messages about ₹0.115 + GST each) plus a provider's monthly plan and setup. Rohan chose the **free option**: admin panel alert with sound + a customer "Send order on WhatsApp" button. Paid WhatsApp API can be added later without rebuilding.

11. **Subcategories** — Yes, subcategories under each main category (wires, switches, lights, fans under Electricals; pipes, taps, fittings under Plumbing; tools, locks, screws under Hardware). Admin can create/edit categories and subcategories from the panel so products are easy to find.

12. **Brands** — Brand name shows on every product, and customers can filter by brand. Most importantly, **brand itself is a variant**: the same product from different brands has different prices, exactly like size or material variants.

13. **Product photos** — Multiple photos allowed per product, not just one. Customer can see the product from different angles/details.

14. **Adding products** — Both options available: add one-by-one manually from admin, and **bulk upload** for adding many products together (Excel template, point 26).

15. **Current location at checkout** — When ordering, customer gets a "use my current location" option. Tapping it shows the browser **location permission popup**, like Flipkart/Meesho. This also helps decide if the order is priority (Andheri/nearby) or low-priority request.

16. **Optional customer login** — Login is not required to order; guest ordering works. If a customer is logged in, their location, mobile number, and other details are saved for convenience, so the next order is faster.

17. **Dummy price + real price** — Flipkart style: a dummy/MRP price shown **struck-through**, real selling price below it, so the offer/discount is visible. This is **optional per product** — with no offer, just one price is put and only that shows.

18. **Admin users** — Only Rohan. No staff accounts. He will use it from **multiple devices** and should see everything on all of them.

19. **Homepage design** — As simple as possible, copying **Meesho's frontend**. Header has only: hamburger menu, brand logo, search bar, and cart button. Nothing else cluttering the top.

20. **Domain and hosting** — Domain decided later. Hosting most probably on **Vercel**. **GitHub** will be used for the code. Tech stack planned: MERN (MongoDB, Express, React, Node.js), like the hotel project.

21. **Login method** — Google login **or** mobile number registration. **No OTP**, because OTP SMS is paid. Customer just registers.

22. **No bottom bar** — Meesho-style mobile bottom navigation (Home/Categories/Cart/Account) is **not** wanted. Navigation stays in the top header and hamburger menu.

23. **Filter and sort** — Yes to filters (price, brand, category) and sorting (price low→high, high→low), but the filter is a **small button**; clicking it opens the options. The filter UI must not restrict or block the user's view of other products.

24. **No order tracking** — No tracking page or status timeline for customers. After ordering, customer is given a **number to call** and ask for order status.

25. **Admin order steps (first version)** — First approved: New → Called → Confirmed → Delivered / Cancelled. Later, at point 68, simplified to just Delivered/Cancelled buttons. The final decision is point 68's simpler version.

26. **Bulk upload format** — Jimmy provides an **Excel template** to fill product details; products upload in bulk from it, along with photos.

27. **Hide/show and featured** — Yes to both. Admin can **hide a product** without deleting it (it disappears from the customer side), and mark products as **Featured / Best Seller**.

28. **Three languages** — Website in **English, Hindi, and Marathi**, for both customer side and admin side.

29. **Password storage** — Registration asks mobile number + password. Rohan wanted plain passwords so, as admin, he can log into any customer's account from his phone to fix issues. Jimmy explained plain-text passwords are dangerous if the database leaks, and gave a better solution: **hashed passwords + an admin "Login as Customer" button** — one tap in admin and he is inside their account, no password needed — plus admin password reset and direct detail editing. **Rohan accepted this.**

30. **Language selector UI** — A very small language line appears **below the header when the website loads**, on both customer and admin sides. User selects English/Hindi/Marathi, and then the line **disappears**.

31. **Shop details on website** — Yes, shop details will be on the site. Numbers: **9833247309** and **8104457588**. Full address and timing confirmed at point 42.

32. **Product page buttons** — Nothing sticky at the bottom. Add to Cart is on the page normally, and whatever is added to cart shows as a **small number badge on top of the cart icon** in the header.

33. **No wishlist** — No wishlist/favourites feature. Customer either buys or doesn't; no heart/save-for-later system.

34. **Rating placement** — Rating option only at the **very bottom of the page in the footer**. Never prompted anywhere — no popups — because that ruins user experience. Later refined at point 62 into a separate rating page linked from the footer.

35. **Homepage banner** — One banner below the search bar/language line. It is **optional**: visible only if set from admin; if not set, it simply isn't there. Banner can be an **image or a video**. Later expanded at points 40, 52, and 61.

36. **No fake-order limit** — No limit on orders per mobile number. Let users order as much as they want, even without OTP verification.

37. **Admin dashboard** — Jimmy's suggestion, per Rohan's "you suggest": compact dashboard with 4 small cards — New Orders, Pending, Requests, Today's Sales — latest orders list below, and quick buttons (Add Product, Orders, Products). Rohan's condition: **not cluttered, and not too spaced out**.

38. **No order export/print** — No Excel download of orders, no printed order slip for delivery. Orders are managed only inside the admin panel.

39. **Auto-translate** — For Hindi/Marathi, use **auto-translate for the whole page**. The website is not coded separately in 3 languages; page content translates automatically.

40. **Banner click page** — Clicking a banner opens a **detail page** describing the banner. Rohan's example: a Diwali scheme banner — "buy this much and get a waterpark picnic award" — banner shows on the homepage, click takes the customer to a page where all scheme details are listed. While setting a banner in admin, admin also sets that page's **title and paragraph**, and both stay editable.

41. **Rating type** — Rating is for the **website/shop**, not per product. **Stars plus comment**, and the comment is **optional** — customer can give only stars.

42. **Shop address and contact** — Both numbers work for **call and WhatsApp**. Address: Baul Pal's Chawl, Mahakali Caves Rd, opposite Model Town, MMRDA Colony, Jogeshwari East / Andheri East border, Mumbai 400093. Coordinates: 19.133737524764538, 72.86980060174882. Hours: Mon–Sun, 8:30 AM – 10:00 PM. Services include electrical, plumbing, hardware/carpenter items, **motor rewinding, and house wiring**.

43. **Product grid** — **2 products per row** on mobile, Meesho style.

44. **Variant cards in listing** — Product card shows the cheapest variant as starting price. And **every variant also has its own separate card**, so a customer can directly search for that exact variant (specific brand/size/watt) and find it as its own card.

45. **Search quality** — All of it: **suggestions while typing, voice search, typo-tolerant approximate results** (wrong spelling still shows matching products), and **debounce** to optimize search so the server isn't hit on every letter.

46. **Admin product tools** — Yes to all: **duplicate/copy product** button for similar products, **search inside admin**, and **bulk price change** (e.g. increase prices across a category).

47. **Repeating alert** — New order alert sound **repeats until admin acknowledges it**, so an order is never missed because one beep wasn't heard.

48. **Customer account page** — Yes to all: **saved addresses, past orders list, and edit details** (name/number) in the customer's account.

49. **Services/repair** — Yes, give the option so customers can **call and ask for any repair issue** — motor rewinding, house wiring, plumbing repair, etc.

50. **Variant display on product page** — Flipkart style: the opened product is on top, and **below it there are small cards with image and description for the other variants** of that product.

51. **Untranslated specs** — Under auto-translate, **brand names and specs stay untranslated** (like "16A", "9W", brand names). Only normal text translates, so technical details never get messed up.

52. **Banner scheduling** — Banner has **start/end dates** so a scheme banner auto-hides after it ends, plus a **manual option to end the banner** anytime from admin.

53. **Rating moderation** — Admin can **delete bad comments** from the ratings.

54. **Acknowledge across devices** — The **Acknowledge button stops the repeating alert sound on all admin devices at once**, not just the one tapped.

55. **No extra checkout fields** — No alternate mobile number field, no note box at checkout. Checkout stays short and simple.

56. **Movable map pin** — After GPS current location, customer can **move the pin on the map** to their exact building/spot.

57. **Install as app (PWA)** — Yes, "Add to Home Screen" so customers get a shop icon on their phone like the Meesho app, without a Play Store app.

58. **Google SEO** — Yes, product pages should come up in **Google search** when people search for electrical/plumbing products near Andheri East.

59. **Services = just the number** — No services list, no enquiry form. Just show the shop number so the user can **call for any service**.

60. **Variant card click behaviour** — Clicking a variant small card changes the main product display to that variant — image, price, details — **like Flipkart**, on the same page.

61. **Multiple banners** — **Multiple banners allowed**, all optional. Only banners set by admin (and within their schedule) appear on the homepage.

62. **Rating page** — Ratings live on a **separate page**. The footer has a link; on that page anyone can **give a rating and see others' ratings**.

63. **Service area** — For repair/service, **just call**. No area restriction or priority system for services like orders have.

64. **Homepage feed** — **Mixed feed** like Meesho — products mixed together in the feed, not strictly featured-first or newest-first sections.

65. **Hamburger menu contents** — Rohan said "you suggest". Jimmy's suggested menu: categories (Electricals/Plumbing/Hardware with subcategories), my account, my orders, language change, call for service/repair, shop address + timing, and rating page link.

66. **Cart saving** — Yes. If a customer adds products, closes the site, and comes back later, the **cart is still saved**.

67. **No maximum quantity** — Customer can order **any quantity** of a product. No cap per product or per order.

68. **Order completion buttons** — Just **2 buttons: Delivered or Cancelled**. When marked Delivered, the order's **price and products automatically save in the database** for sales records. This replaces the longer step flow from point 25.

69. **Requests auto-delete** — Low-priority outside-area requests **auto-delete after 15 days**, so the requests list never piles up with old junk.

70. **Sales report page** — Sales has its **own separate page** in admin, with filter options: **day, date-to-date, month, year, and all**. It works from the delivered orders saved at point 68.

71. **Image processing** — Yes: product images are **auto-compressed and cropped square** on upload, so all cards look equal and pages load fast.

72. **One colour theme** — Just **1 colour theme** that we choose. No dark mode/light mode changing option for anyone.

73. **Logo design** — Jimmy designs it from Rohan's description: a **circle**, with a **smaller circle inside just next to it so it looks like a border**, letter **P in the centre** of the circle, and a **lightning bolt over the circle under the letter** — just the normal simple lightning line, like the reference image Rohan sent (black outline bolt), no realistic/actual lightning effect.

---

## 5. Final system summary

### Customer side pages
- **Home:** ☰ menu → logo → search → cart icon with badge; small language line at startup (disappears after selection); optional banner(s); mixed product feed, 2 per row on mobile; footer with shop details and rating-page link at the very bottom.
- **Category / subcategory / search results:** variant cards, small filter/sort button, fuzzy + voice search with suggestions and debounce.
- **Product page:** Flipkart style — product on top, variant small cards below, click changes variant; MRP struck-through + real price (optional offer); multiple photos; Add to Cart / Buy on page, nothing sticky.
- **Cart:** saved across visits, quantity change, no max quantity.
- **Checkout:** name, mobile, address, pincode/area, current-location with permission popup, movable map pin. No alternate number, no note. Guest or logged-in.
- **Order placed:** confirmation + call number for status + free "Send order on WhatsApp" button. No tracking page.
- **Account:** Google or mobile+password login (hashed, no OTP); saved addresses, past orders, edit details.
- **Banner detail page:** title + paragraph set by admin (e.g. Diwali scheme).
- **Rating page:** stars + optional comment, see others' ratings; linked only from footer bottom, never prompted.
- **Services:** just the shop number to call for repair/service.
- **Languages:** English/Hindi/Marathi via auto-translate; brand/specs untranslated.
- **PWA** Add to Home Screen + **SEO** for Google search.

### Admin side pages
- **Dashboard:** compact — New Orders, Pending, Requests, Today's Sales cards; latest orders; quick buttons. Not cluttered, not too spaced.
- **Products:** add/edit/delete/hide/show/featured, dynamic variant fields (brand/size/material/watt/etc., each variant own price + optional MRP), multiple photos auto-compressed/square, duplicate product, admin search, bulk price change, bulk Excel upload.
- **Categories/subcategories/brands:** create/edit.
- **Orders:** priority orders with repeating sound alert until Acknowledge (stops on all devices); customer number/address/location/products; Delivered/Cancelled buttons; delivered orders auto-save price + products for sales.
- **Requests:** low-priority outside-area orders, no alert, auto-delete after 15 days.
- **Sales report:** separate page, filters day / date-to-date / month / year / all.
- **Banners:** multiple, optional, image/video, start/end schedule + manual end, detail-page title + paragraph editable.
- **Customers:** Login as Customer button, password reset, edit details.
- **Ratings:** view and delete bad comments.
- **Language line** on admin side too, auto-translate.

### Order flow
1. Customer browses mixed feed / searches (fuzzy, voice, suggestions) / filters by category, subcategory, brand, price.
2. Opens product, picks variant from small cards (price changes like Flipkart), adds to cart (badge count on cart icon) or buys.
3. Checkout with details + current location/map pin, or saved details if logged in.
4. System checks area: Andheri East/West, Jogeshwari, Vile Parle, Powai, Marol, Sakinaka → **priority order + repeating alert**; anywhere else → **silent low-priority request**.
5. Customer sees confirmation, call number for status, and WhatsApp send button.
6. Rohan acknowledges alert, calls customer, decides payment + delivery fee + delivery details. Same-day delivery.
7. Rohan marks **Delivered** (price + products auto-saved for sales report) or **Cancelled**.
8. Requests auto-delete after 15 days if untouched.

### Technical plan
- **Stack:** MERN — MongoDB, Express, React, Node.js.
- **Code:** GitHub repository (name pending).
- **Hosting:** most probably Vercel. **Domain:** pending.
- **Performance:** ~1000 products × variants; paginated/infinite loading, search indexing, debounced fuzzy search, image compression + square crop + lazy loading.
- **Security:** hashed customer passwords, admin-only panel, Login as Customer for support.
- **Design:** Meesho-style mobile-first frontend, one fixed colour theme (final colour pending), logo per point 73 (approval pending).

---

## 6. Still pending to decide later

- Domain name
- GitHub repo name
- Final website colour (one fixed theme)
- Logo final approval after design
- Exact subcategory and brand lists
- Real product data and photos for manual/bulk upload
- Paid automatic WhatsApp API alerts (optional, later)

---

*End of complete chat plan — Pal Electrical Plumbing and Hardware, 12 December 2026.*
