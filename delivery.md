# Implement Delivery Location & Boundary Management – MANOC

I need to implement a complete delivery location management system in my existing MANOC application.

**Existing tech stack:**

- Frontend: React
- Backend: NestJS
- ORM: Prisma
- Database: PostgreSQL (Aiven)
- Maps: Google Maps Platform
- Image storage: Cloudflare R2

The admin panel and customer website are already developed. Do not redesign or disturb existing features. Integrate this functionality into the existing architecture, UI design system, authentication, authorization and checkout flow.

## 1. Admin Panel – Delivery Location Management

Add a new admin sidebar menu/tab named **Delivery Locations**.

Admin should be able to create and manage multiple delivery areas.

### Create Delivery Location

Provide a form with the following fields:

- Location/Area Name (e.g. Brahmavara, Udupi, Kundapura).
- Description (optional).
- Interactive Google Map.
- Search location/address on the map.
- Draw a custom delivery boundary using a polygon drawing tool.
- Allow admin to edit polygon points before saving.
- Default Delivery Charge (₹).
- Additional Custom Charges.

### Custom Charges

Admin should be able to add multiple custom charges for each delivery area.

For example:

- Delivery Charge: ₹40
- Handling Charge: ₹10
- Remote Area Charge: ₹20

Each custom charge should have:

- Charge name.
- Amount.
- Optional description.
- Enable/disable option.

Display the total applicable delivery charges clearly.

Allow admin to add, edit, activate/deactivate and delete delivery locations, with proper validation and confirmation dialogs.

## 2. Boundary Overlap Validation (VERY IMPORTANT)

Two delivery areas must never overlap.

When an admin creates or edits a delivery area:

- Check the new polygon against all existing active delivery area polygons.
- If any polygon overlaps or intersects an existing polygon, prevent saving.
- Show a clear error message identifying the existing delivery area causing the conflict.
- Allow saving only when the boundary is valid and does not overlap another active delivery area.
- Perform this validation on the backend as well, not just the frontend.
- Handle polygon edge intersections, shared boundaries and containment cases correctly.
- Perform the same validation when editing an existing delivery area, excluding the current area itself.

Use a reliable geospatial geometry solution. Prefer PostgreSQL PostGIS if supported by the current Aiven PostgreSQL setup. Otherwise, use a reliable geometry library with proper backend validation.

Do not rely only on Google Maps drawing tools for overlap prevention.

## 3. Customer Website – Checkout Delivery Location Selection

Integrate a delivery location selection section into the existing checkout page.

Customer should be able to:

1. Search for their delivery address using Google Places Autocomplete.
2. Select an address from search results.
3. Display the selected location on an interactive Google Map.
4. Allow the customer to move the map marker to adjust the exact delivery location.
5. Enter or edit their complete house address, apartment, landmark and other address details.
6. Save the selected location.

Capture and send the following information to the backend:

- Complete delivery address.
- Latitude.
- Longitude.
- Google Place ID, if available.
- Selected delivery area ID.

## 4. Delivery Area Detection

When the customer selects a location:

- Send latitude and longitude to the NestJS backend.
- Backend must determine which delivery area contains those coordinates.
- If the coordinates fall inside an active delivery area, return that area's details.
- If the location is outside all delivery areas, show a message such as "Sorry, we currently don't deliver to this location."

Do not trust the delivery area ID or delivery charge sent by the frontend. Always validate the coordinates and calculate the applicable charges on the backend.

## 5. Delivery Charges in Checkout

When a valid delivery area is identified:

- Display the delivery area name.
- Display its default delivery charge.
- Display all enabled custom charges separately.
- Display the total delivery charges.
- Update the checkout order summary dynamically.

Example:

Delivery Area: Brahmavara

Delivery Charge: ₹40  
Handling Charge: ₹10  
Remote Area Charge: ₹20

Total Delivery Charges: ₹70

If the customer changes their delivery location, recalculate the applicable delivery charges.

If no delivery area matches, prevent checkout.

## 6. Database & Prisma

Design scalable database models for:

- DeliveryLocation
- DeliveryLocationCharge
- CustomerDeliveryAddress (or integrate with the existing address model).

Store delivery polygon coordinates in an appropriate PostgreSQL-compatible geospatial format.

Include:

- Delivery location name and description.
- Polygon boundary coordinates.
- Default delivery charge.
- Active/inactive status.
- Custom charges and their statuses.
- Created/updated timestamps.
- Admin user references for audit tracking where appropriate.

For orders, store a snapshot of:

- Selected delivery address.
- Latitude and longitude.
- Delivery location ID and name.
- Individual delivery charge names and amounts.
- Final delivery charge total.

Past orders must retain their original delivery charges even if an admin changes the delivery area pricing later.

Follow existing Prisma naming conventions and database relationships.

## 7. Backend APIs

Implement properly validated NestJS APIs for:

**Admin:**

- Create delivery location.
- List delivery locations.
- Get delivery location details.
- Update delivery location and charges.
- Activate/deactivate delivery location.
- Delete delivery location where safe.
- Validate polygon boundaries and overlaps.

**Customer:**

- Check delivery availability using latitude and longitude.
- Get applicable delivery charges.
- Save/update customer delivery address.

Apply existing authentication and role-based authorization. Only authorized admins can manage delivery locations.

## 8. Important Implementation Requirements

- Inspect the existing codebase before making changes.
- Reuse existing components, layouts, authentication, API services and coding conventions.
- Do not create duplicate modules or unnecessary new architecture.
- Add proper Prisma migrations.
- Validate all inputs on the backend.
- Prevent customers from manipulating delivery charges or selecting unauthorized delivery areas.
- Handle edge cases such as invalid coordinates, missing polygons and inactive areas.
- Ensure the checkout experience works on mobile and desktop.
- Keep Google Maps API keys restricted appropriately.
- Never expose backend secrets.

## 9. Expected Workflow

**Admin workflow:**

Admin Panel → Delivery Locations → Add Location → Search/Draw Boundary → Configure Delivery Charge → Add Custom Charges → Validate Overlap → Save.

**Customer workflow:**

Checkout → Enter/Search Address → Select Pin on Map → Backend Checks Delivery Area → Display Applicable Charges → Confirm Address → Place Order.

## 10. Before Implementation

First inspect the existing frontend, backend, Prisma schema and checkout flow.

Identify the files and modules that need modifications.

Then implement this feature end-to-end, including database changes, backend APIs, admin UI and customer checkout integration.

Do not replace existing functionality or use mock data. Ensure all features are connected to the real backend and PostgreSQL database.

After implementation, provide a summary of modified files, migrations, environment variables, Google Maps APIs required and testing steps.

For the Delivery Location Management feature, I don't want to use Google Maps because it requires billing details.

Instead, use:

- Leaflet for interactive maps.
- OpenStreetMap as the map data source.
- Leaflet-Geoman for drawing and editing delivery boundary polygons.
- Turf.js for frontend polygon validation and overlap detection.
- NestJS backend for authoritative boundary overlap and delivery eligibility validation.

For customer checkout:

- Provide address/location search.
- Allow customers to select and adjust their exact location using a map marker.
- Capture latitude and longitude.
- Integrate a suitable geocoding provider for address search.
- Keep the map provider configurable so we can change it later.

Use free/open-source solutions wherever practical. Do not use Google Maps APIs or require Google billing.

Keep all existing MANOC UI, backend architecture and delivery functionality requirements unchanged.
