import React, { useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useProductsStore } from '../store/useProductsStore';
import { useAuthStore } from '../store/useAuthStore';
import { colors } from '../theme/colors';

export default function ProductCatalogScreen({ navigation }) {
  const { products, fetchProducts, isLoading } = useProductsStore();
  const { logout } = useAuthStore();

  useEffect(() => {
    fetchProducts();
  }, []);

  const renderItem = ({ item }) => (
    <TouchableOpacity 
      style={styles.card}
      onPress={() => navigation.navigate('ProductDetails', { id: item.id })}
    >
      <View style={styles.cardContent}>
        <Text style={styles.productName}>{item.name}</Text>
        <Text style={styles.productPrice}>${item.price.toFixed(2)}</Text>
      </View>
      <View style={styles.cardFooter}>
        <Text style={styles.productCategory}>{item.category.toUpperCase()}</Text>
        <Text style={styles.productStock}>Stock: {item.stock}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate('Dashboard')}>
          <Text style={{ color: colors.onSurfaceVariant, fontSize: 13, letterSpacing: 2, fontWeight: '600', marginBottom: 8 }}>{'< DASHBOARD'}</Text>
        </TouchableOpacity>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.title}>CATALOG</Text>
          <View style={styles.headerActions}>
            <TouchableOpacity onPress={() => navigation.navigate('Cart')} style={styles.actionButton}>
              <Text style={styles.actionText}>CART</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={logout} style={[styles.actionButton, styles.logoutBtn]}>
              <Text style={[styles.actionText, { color: colors.error }]}>LOGOUT</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {isLoading ? (
        <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    paddingTop: 60,
    borderBottomWidth: 1,
    borderBottomColor: colors.outlineVariant,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.onSurface,
    letterSpacing: 2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 16,
  },
  actionButton: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  actionText: {
    color: colors.primary,
    fontWeight: '600',
    fontSize: 14,
    letterSpacing: 1,
  },
  list: {
    padding: 16,
  },
  card: {
    backgroundColor: 'rgba(30, 30, 30, 0.6)',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
  },
  cardContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  productName: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.onSurface,
    flex: 1,
  },
  productPrice: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.primary,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  productCategory: {
    fontSize: 12,
    color: colors.onSurfaceVariant,
    letterSpacing: 1,
  },
  productStock: {
    fontSize: 12,
    color: colors.outline,
  },
  loader: {
    marginTop: 48,
  }
});
