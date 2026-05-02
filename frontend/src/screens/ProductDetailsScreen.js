import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useProductsStore } from '../store/useProductsStore';
import { useCartStore } from '../store/useCartStore';
import { colors } from '../theme/colors';

export default function ProductDetailsScreen({ route, navigation }) {
  const { id } = route.params;
  const { currentProduct, fetchProductById, isLoading } = useProductsStore();
  const { addToCart, isLoading: isAdding } = useCartStore();

  useEffect(() => {
    fetchProductById(id);
  }, [id]);

  const handleAddToCart = async () => {
    await addToCart(id, 1);
    navigation.navigate('Cart');
  };

  if (isLoading || !currentProduct) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>{'< BACK'}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        <Text style={styles.category}>{currentProduct.category.toUpperCase()}</Text>
        <Text style={styles.title}>{currentProduct.name}</Text>
        
        <View style={styles.divider} />

        <View style={styles.specRow}>
          <Text style={styles.specLabel}>PRICE</Text>
          <Text style={styles.specValue}>${currentProduct.price.toFixed(2)}</Text>
        </View>
        <View style={styles.specRow}>
          <Text style={styles.specLabel}>AVAILABILITY</Text>
          <Text style={styles.specValue}>{currentProduct.stock > 0 ? 'IN STOCK' : 'OUT OF STOCK'}</Text>
        </View>

      </View>

      <View style={styles.footer}>
        <TouchableOpacity 
          style={[styles.button, currentProduct.stock === 0 && styles.buttonDisabled]} 
          onPress={handleAddToCart}
          disabled={currentProduct.stock === 0 || isAdding}
        >
          {isAdding ? (
            <ActivityIndicator color={colors.surface} />
          ) : (
            <Text style={styles.buttonText}>
              {currentProduct.stock === 0 ? 'OUT OF STOCK' : 'ADD TO CART'}
            </Text>
          )}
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
  centerContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    padding: 24,
    paddingTop: 60,
  },
  backButton: {
    paddingVertical: 8,
  },
  backText: {
    color: colors.onSurfaceVariant,
    fontSize: 14,
    letterSpacing: 2,
    fontWeight: '600',
  },
  content: {
    padding: 24,
    flex: 1,
  },
  category: {
    color: colors.primary,
    fontSize: 12,
    letterSpacing: 2,
    fontWeight: '600',
    marginBottom: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.onSurface,
    marginBottom: 32,
    letterSpacing: -1,
  },
  divider: {
    height: 1,
    backgroundColor: colors.outlineVariant,
    marginBottom: 32,
  },
  specRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  specLabel: {
    color: colors.onSurfaceVariant,
    fontSize: 14,
    letterSpacing: 1,
  },
  specValue: {
    color: colors.onSurface,
    fontSize: 16,
    fontWeight: '500',
  },
  footer: {
    padding: 24,
    paddingBottom: 48,
    borderTopWidth: 1,
    borderTopColor: colors.outlineVariant,
    backgroundColor: colors.surfaceDim,
  },
  button: {
    backgroundColor: colors.primary,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  buttonDisabled: {
    backgroundColor: colors.surfaceBright,
  },
  buttonText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 1,
  }
});
