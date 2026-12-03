import {
  collection,
  doc,
  DocumentData,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import {db, handleFirestoreError, OperationType} from '../config/firebase';
import {
  CategoryInput,
  InventoryItem,
  InventoryUnit,
  Product,
  ProductCategory,
  ProductInput,
  RecipeItem,
  UserAccount,
} from '../types/models';
import {requireCafeId} from '../utils/formatters';
import {calculateRecipeCost, roundQty, roundTND} from '../utils/units';
import {buildAuditPayload, createAuditDocRef} from './auditService';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  return null;
}

export function mapCategoryDoc(id: string, data: DocumentData): ProductCategory {
  return {
    id,
    cafeId: String(data.cafeId || ''),
    nameAr: String(data.nameAr || ''),
    nameEn: String(data.nameEn || ''),
    nameFr: String(data.nameFr || ''),
    sortOrder: Number(data.sortOrder || 0),
    createdBy: String(data.createdBy || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function mapProductDoc(id: string, data: DocumentData): Product {
  const rawRecipe = Array.isArray(data.recipe) ? data.recipe : [];
  const recipe: RecipeItem[] = rawRecipe.map((r) => ({
    itemId: String(r.itemId || ''),
    quantity: Number(r.quantity || 0),
    unit: (r.unit as InventoryUnit) || 'piece',
  }));

  return {
    id,
    cafeId: String(data.cafeId || ''),
    nameAr: String(data.nameAr || ''),
    nameEn: String(data.nameEn || ''),
    nameFr: String(data.nameFr || ''),
    categoryId: String(data.categoryId || ''),
    price: Number(data.price || 0),
    imageUrl: String(data.imageUrl || ''),
    isActive: data.isActive !== false,
    recipe,
    computedCost: Number(data.computedCost || 0),
    createdBy: String(data.createdBy || ''),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

export function subscribeToCategories(
  cafeId: string,
  onData: (categories: ProductCategory[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'categories';
  const q = query(collection(db, path), where('cafeId', '==', cafeId));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapCategoryDoc(d.id, d.data()))
        .sort((a, b) => a.sortOrder - b.sortOrder);
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToProducts(
  cafeId: string,
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!cafeId) {
    onData([]);
    return () => {};
  }
  const path = 'products';
  const q = query(collection(db, path), where('cafeId', '==', cafeId));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((d) => mapProductDoc(d.id, d.data()))
        .sort((a, b) => a.nameAr.localeCompare(b.nameAr));
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createCategory(
  adminUser: UserAccount,
  input: CategoryInput
): Promise<string> {
  const catRef = doc(collection(db, 'categories'));
  const cafeId = requireCafeId(adminUser.cafeId);
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(catRef, {
      id: catRef.id,
      cafeId,
      nameAr: input.nameAr.trim().slice(0, 60),
      nameEn: (input.nameEn || input.nameAr).trim().slice(0, 60),
      nameFr: (input.nameFr || input.nameAr).trim().slice(0, 60),
      sortOrder: Math.max(0, Math.round(input.sortOrder ?? 10)),
      createdBy: adminUser.uid,
      createdAt: now,
      updatedAt: now,
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'CREATE_CATEGORY',
        targetUid: catRef.id,
        targetUsername: input.nameAr.trim(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Created category "${input.nameAr.trim()}" / "${input.nameEn.trim()}".`,
      })
    );

    await batch.commit();
    return catRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `categories/${catRef.id}`);
  }
}

export async function deleteCategory(
  adminUser: UserAccount,
  category: ProductCategory
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (category.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'categories', category.id));

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'DELETE_CATEGORY',
        targetUid: category.id,
        targetUsername: category.nameAr,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Deleted category "${category.nameAr}".`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${category.id}`);
  }
}

export async function createProduct(
  adminUser: UserAccount,
  input: ProductInput,
  inventoryMap: Map<string, InventoryItem>
): Promise<string> {
  const prodRef = doc(collection(db, 'products'));
  const cafeId = requireCafeId(adminUser.cafeId);
  const computedCost = calculateRecipeCost(input.recipe, inventoryMap);
  const cleanRecipe = input.recipe.filter((r) => r.itemId && r.quantity > 0);

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    batch.set(prodRef, {
      id: prodRef.id,
      cafeId,
      nameAr: input.nameAr.trim().slice(0, 100),
      nameEn: (input.nameEn || input.nameAr).trim().slice(0, 100),
      nameFr: (input.nameFr || input.nameAr).trim().slice(0, 100),
      categoryId: input.categoryId,
      price: roundTND(Math.max(0, input.price)),
      imageUrl: input.imageUrl.trim().slice(0, 1000),
      isActive: input.isActive,
      recipe: cleanRecipe,
      computedCost,
      createdBy: adminUser.uid,
      createdAt: now,
      updatedAt: now,
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'CREATE_PRODUCT',
        targetUid: prodRef.id,
        targetUsername: input.nameAr.trim(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Created product "${input.nameAr.trim()}" (${roundTND(input.price).toFixed(3)} TND).`,
      })
    );

    await batch.commit();
    return prodRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `products/${prodRef.id}`);
  }
}

export async function updateProduct(
  adminUser: UserAccount,
  product: Product,
  input: ProductInput,
  inventoryMap: Map<string, InventoryItem>
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (product.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  const computedCost = calculateRecipeCost(input.recipe, inventoryMap);
  const cleanRecipe = input.recipe.filter((r) => r.itemId && r.quantity > 0);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'products', product.id), {
      nameAr: input.nameAr.trim().slice(0, 100),
      nameEn: (input.nameEn || input.nameAr).trim().slice(0, 100),
      nameFr: (input.nameFr || input.nameAr).trim().slice(0, 100),
      categoryId: input.categoryId,
      price: roundTND(Math.max(0, input.price)),
      imageUrl: input.imageUrl.trim().slice(0, 1000),
      isActive: input.isActive,
      recipe: cleanRecipe,
      computedCost,
      updatedAt: serverTimestamp(),
    });

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'UPDATE_PRODUCT',
        targetUid: product.id,
        targetUsername: input.nameAr.trim(),
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Updated product "${input.nameAr.trim()}" (${roundTND(input.price).toFixed(3)} TND).`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
  }
}

export async function deleteProduct(
  adminUser: UserAccount,
  product: Product
): Promise<void> {
  const cafeId = requireCafeId(adminUser.cafeId);
  if (product.cafeId !== cafeId) {
    throw new Error('CROSS_TENANT_ACCESS_DENIED');
  }
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'products', product.id));

    const auditRef = createAuditDocRef();
    batch.set(
      auditRef,
      buildAuditPayload({
        id: auditRef.id,
        cafeId,
        action: 'DELETE_PRODUCT',
        targetUid: product.id,
        targetUsername: product.nameAr,
        performedByUid: adminUser.uid,
        performedByUsername: adminUser.username,
        details: `Deleted product "${product.nameAr}".`,
      })
    );

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${product.id}`);
  }
}

export interface ProductRecipePatch {
  product: Product;
  quantity: number;
  unit: InventoryUnit;
}

/**
 * Applies or updates (or removes if quantity <= 0) an ingredient across multiple products in safe batches.
 */
export async function applyIngredientRuleBatch(params: {
  adminUser: UserAccount;
  itemId: string;
  patches: ProductRecipePatch[];
  inventoryMap: Map<string, InventoryItem>;
  summaryNote: string;
}): Promise<number> {
  const {adminUser, itemId, patches, inventoryMap, summaryNote} = params;
  const cafeId = requireCafeId(adminUser.cafeId);
  if (!itemId || patches.length === 0) return 0;

  const updates: {product: Product; nextRecipe: RecipeItem[]; nextCost: number}[] = [];

  for (const patch of patches) {
    const product = patch.product;
    if (product.cafeId !== cafeId) {
      throw new Error('CROSS_TENANT_ACCESS_DENIED');
    }

    const cleanQty = roundQty(Math.max(0, Number(patch.quantity) || 0));
    const existingEntry = product.recipe.find((r) => r.itemId === itemId);

    if (cleanQty <= 0 && !existingEntry) {
      continue;
    }
    if (
      existingEntry &&
      cleanQty > 0 &&
      Math.abs(existingEntry.quantity - cleanQty) < 0.000001 &&
      existingEntry.unit === patch.unit
    ) {
      continue;
    }

    const nextRecipe = product.recipe.filter((r) => r.itemId !== itemId);
    if (cleanQty > 0) {
      nextRecipe.push({
        itemId,
        quantity: cleanQty,
        unit: patch.unit,
      });
    }

    const nextCost = calculateRecipeCost(nextRecipe, inventoryMap);
    updates.push({product, nextRecipe, nextCost});
  }

  if (updates.length === 0) return 0;

  // Chunk max 5 product updates per WriteBatch so Firestore rule getAfter/existsAfter limits (20/batch) are never exceeded.
  const CHUNK_SIZE = 5;
  try {
    for (let start = 0; start < updates.length; start += CHUNK_SIZE) {
      const slice = updates.slice(start, start + CHUNK_SIZE);
      const batch = writeBatch(db);
      const now = serverTimestamp();

      for (const item of slice) {
        batch.update(doc(db, 'products', item.product.id), {
          recipe: item.nextRecipe,
          computedCost: item.nextCost,
          updatedAt: now,
        });
      }

      if (start === 0) {
        const auditRef = createAuditDocRef();
        batch.set(
          auditRef,
          buildAuditPayload({
            id: auditRef.id,
            cafeId,
            action: 'UPDATE_PRODUCT',
            targetUid: itemId,
            targetUsername: `${updates.length} products`,
            performedByUid: adminUser.uid,
            performedByUsername: adminUser.username,
            details: `${summaryNote} (${updates.length} product recipes updated).`,
          })
        );
      }

      await batch.commit();
    }

    return updates.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/batch_rule_${itemId}`);
  }
}

