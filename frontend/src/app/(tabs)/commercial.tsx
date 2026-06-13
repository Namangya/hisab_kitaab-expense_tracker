import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInUp } from 'react-native-reanimated';

const MOCK_CUSTOMERS = [
  { id: '1', name: 'Rahul Sharma', lastTx: '₹ 1,200', date: 'Today' },
  { id: '2', name: 'Ayesha Khan', lastTx: '₹ 450', date: 'Yesterday' },
];

export default function CommercialScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Shop Ledger</Text>
        <TouchableOpacity style={styles.addBtn}>
          <Ionicons name="add" size={24} color="#F8FAFC" />
        </TouchableOpacity>
      </View>

      <Animated.View entering={FadeInUp.delay(200)} style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>Monthly Revenue</Text>
        <Text style={styles.summaryAmount}>₹ 45,200</Text>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>Active Customers</Text>
            <Text style={styles.statValue}>124</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>Pending Dues</Text>
            <Text style={styles.statValue}>₹ 3,400</Text>
          </View>
        </View>
      </Animated.View>

      <Text style={styles.sectionTitle}>Recent Customers</Text>
      <FlatList
        data={MOCK_CUSTOMERS}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInUp.delay(300 + (index * 100))} style={styles.customerItem}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{item.name.charAt(0)}</Text>
            </View>
            <View style={styles.customerDetails}>
              <Text style={styles.customerName}>{item.name}</Text>
              <Text style={styles.customerDate}>Last visit: {item.date}</Text>
            </View>
            <Text style={styles.customerTx}>+{item.lastTx}</Text>
          </Animated.View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 30,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 28,
    fontWeight: 'bold',
  },
  addBtn: {
    backgroundColor: '#3B82F6',
    padding: 8,
    borderRadius: 12,
  },
  summaryCard: {
    backgroundColor: '#1E293B',
    borderRadius: 24,
    padding: 24,
    marginBottom: 30,
    borderWidth: 1,
    borderColor: '#334155',
  },
  summaryLabel: {
    color: '#94A3B8',
    fontSize: 14,
    marginBottom: 8,
  },
  summaryAmount: {
    color: '#10B981',
    fontSize: 36,
    fontWeight: 'bold',
    marginBottom: 24,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#334155',
    paddingTop: 16,
  },
  stat: {
    flex: 1,
  },
  statLabel: {
    color: '#94A3B8',
    fontSize: 12,
    marginBottom: 4,
  },
  statValue: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '600',
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  customerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#3B82F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  customerDetails: {
    flex: 1,
  },
  customerName: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  customerDate: {
    color: '#94A3B8',
    fontSize: 12,
  },
  customerTx: {
    color: '#10B981',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
