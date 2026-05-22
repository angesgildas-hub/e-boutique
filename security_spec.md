# Security Specification - E-Boutique Manager

## Data Invariants
1. A product must have a name, price, and stock quantity.
2. An order must be linked to a valid customer and contain at least one item.
3. Order status can only transition from 'pending' to 'completed' or 'cancelled'.
4. Immutability: `createdAt` should never change.
5. Ownership: Only authenticated users can manage products, orders, and customers (assuming this is an admin/owner app).

## The Dirty Dozen Payloads (Negative Tests)

1. **Identity Spoofing**: Attempt to create a product with a spoofed `ownerId` (if we had one, but here it's admin-wide).
2. **State Shortcut**: Updating an order status from 'cancelled' to 'completed'.
3. **ID Poisoning**: Creating a product with a 2KB junk string as ID.
4. **Shadow field**: Adding `isVerified: true` to a customer profile.
5. **Zero stock**: Creating a product with negative stock.
6. **Free items**: Creating an order with price 0.
7. **Timestamp fraud**: Setting a manual `createdAt` in the past.
8. **PII Leak**: A guest trying to read the customer collection.
9. **Mass deletion**: Trying to delete the entire products collection.
10. **Type mismatch**: Setting `price` as a string.
11. **Orphaned Order**: Creating an order for a customer ID that doesn't exist.
12. **Recursive Cost Attack**: A malicious query with thousands of `get()` calls in rules (not possible here due to simple rules).

## Test Runner (Conceptual)
`firestore.rules.test.ts` will verify these payloads are blocked.
