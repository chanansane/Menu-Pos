import { supabase } from './supabase';

/**
 * =====================================
 * MENUS API
 * =====================================
 */

// Fetch all menus
export async function getMenus() {
  const { data, error } = await supabase
    .from('menus')
    .select('*')
    .order('category', { ascending: true })
    .order('name', { ascending: true });
  
  if (error) {
    console.error('Error fetching menus:', error);
    throw error;
  }
  return data;
}

// Create a new menu item
export async function createMenu(menu) {
  const { data, error } = await supabase
    .from('menus')
    .insert([menu])
    .select()
    .single();

  if (error) {
    console.error('Error creating menu:', error);
    throw error;
  }
  return data;
}

// Update a menu item
export async function updateMenu(id, updates) {
  const { data, error } = await supabase
    .from('menus')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating menu:', error);
    throw error;
  }
  return data;
}

// Delete a menu item
export async function deleteMenu(id) {
  const { error } = await supabase
    .from('menus')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting menu:', error);
    throw error;
  }
}

/**
 * =====================================
 * ORDERS API
 * =====================================
 */

// Fetch orders (e.g., for Admin/Kitchen)
export async function getOrders(status = null) {
  let query = supabase.from('orders').select(`
    *,
    order_items (
      *,
      menus (*)
    )
  `).order('created_at', { ascending: false });

  if (status) {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) {
    console.error('Error fetching orders:', error);
    throw error;
  }
  return data;
}

// Create a new order with items
export async function createOrder(orderData, orderItemsData) {
  // 1. Create the order
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert([orderData])
    .select()
    .single();

  if (orderError) {
    console.error('Error creating order:', orderError);
    throw orderError;
  }

  // 2. Attach the new order ID to the items
  const itemsWithOrderId = orderItemsData.map(item => ({
    ...item,
    order_id: order.id
  }));

  // 3. Create the order items
  const { data: items, error: itemsError } = await supabase
    .from('order_items')
    .insert(itemsWithOrderId)
    .select();

  if (itemsError) {
    console.error('Error creating order items:', itemsError);
    // Note: depending on requirement, you might want to rollback the order creation here
    throw itemsError;
  }

  return { order, items };
}

// Update order status
export async function updateOrderStatus(orderId, status) {
  const { data, error } = await supabase
    .from('orders')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', orderId)
    .select()
    .single();

  if (error) {
    console.error('Error updating order status:', error);
    throw error;
  }
  return data;
}

/**
 * =====================================
 * ORDER ITEMS API
 * =====================================
 */

// Update an individual order item's status (e.g. kitchen marking an item as done)
export async function updateOrderItemStatus(itemId, item_status) {
  const { data, error } = await supabase
    .from('order_items')
    .update({ item_status })
    .eq('id', itemId)
    .select()
    .single();

  if (error) {
    console.error('Error updating order item status:', error);
    throw error;
  }
  return data;
}
