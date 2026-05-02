import React, { useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useCartStore } from '../store/useCartStore';
import { colors } from '../theme/colors';

export default function CartScreen({ navigation }) {
  const { items, total, fetchCart, removeFromCart, isLoading } = useCartStore();

  useEffect(() => {
    fetchCart();
  }, []);

  const renderItem = ({ item }) => (
    <View style={styles.cartItem}>
      <View style={styles.itemInfo}>
        <Text style={styles.itemName}>Product ID: {item.productId}</Text>
        <Text style={styles.itemPrice}>${item.price.toFixed(2)} x {item.quantity}</Text>
      </View>
      <TouchableOpacity 
        style={styles.removeButton} 
        onPress={() => removeFromCart(item.productId)}
      >
        <Text style={styles.removeText}>REMOVE</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>{'< BACK'}</Text>
        </TouchableOpacity>
        <Text style={styles.title}>YOUR CART</Text>
      </View>

      {isLoading && items.length === 0 ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.productId.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.emptyText}>Cart is empty.</Text>
          }
        />
      )}

      <View style={styles.footer}>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>TOTAL</Text>
          <Text style={styles.totalValue}>${total.toFixed(2)}</Text>
        </View>
        <TouchableOpacity style={styles.checkoutButton} disabled={items.length === 0}>
          <Text style={styles.checkoutText}>CHECKOUT</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    padding: 24,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
  },
  backButton: {
    marginBottom: 16,
  },
  backText: {
    color: colors.onSurfaceVariant,
    fontSize: 14,
    letterSpacing: 2,
    fontWeight: '600',
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.onSurface,
    letterSpacing: 2,
  },
  list: {
    padding: 16,
  },
  cartItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(30, 30, 30, 0.6)',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    color: colors.onSurface,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  itemPrice: {
    color: colors.primary,
    fontSize: 14,
  },
  removeButton: {
    padding: 8,
  },
  removeText: {
    color: colors.error,
    fontSize: 12,
    letterSpacing: 1,
    fontWeight: '600',
  },
  emptyText: {
    color: colors.onSurfaceVariant,
    textAlign: 'center',
    marginTop: 48,
    fontSize: 16,
  },
  loader: {
    marginTop: 48,
  },
  footer: {
    padding: 24,
    paddingBottom: 48,
    backgroundColor: colors.surfaceDim,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  totalLabel: {
    color: colors.onSurfaceVariant,
    fontSize: 16,
    letterSpacing: 1,
  },
  totalValue: {
    color: colors.primary,
    fontSize: 24,
    fontWeight: '700',
  },
  checkoutButton: {
    backgroundColor: colors.primary,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  checkoutText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  }
});
