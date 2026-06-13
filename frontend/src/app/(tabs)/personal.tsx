import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInUp } from 'react-native-reanimated';

const MOCK_EXPENSES = [
  { id: '1', title: 'Lunch at Cafe', amount: 450, date: 'Today, 1:30 PM' },
  { id: '2', title: 'Uber to Office', amount: 200, date: 'Today, 9:00 AM' },
  { id: '3', title: 'Movie Tickets', amount: 900, date: 'Yesterday, 8:00 PM' },
];

export default function PersonalScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Good Morning,</Text>
          <Text style={styles.name}>User</Text>
        </View>
        <TouchableOpacity style={styles.profileBtn}>
          <Ionicons name="person" size={20} color="#F8FAFC" />
        </TouchableOpacity>
      </View>

      <Animated.View entering={FadeInUp.delay(200)} style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Total Balance</Text>
        <Text style={styles.balanceAmount}>₹ 4,500.00</Text>
        <View style={styles.balanceActions}>
          <TouchableOpacity style={styles.actionBtn}>
            <Ionicons name="add-circle-outline" size={20} color="#F8FAFC" />
            <Text style={styles.actionText}>Add</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn}>
            <Ionicons name="people-outline" size={20} color="#F8FAFC" />
            <Text style={styles.actionText}>Split</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      <Text style={styles.sectionTitle}>Recent Transactions</Text>
      <FlatList
        data={MOCK_EXPENSES}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInUp.delay(300 + (index * 100))} style={styles.transactionItem}>
            <View style={styles.transactionIcon}>
              <Ionicons name="receipt-outline" size={20} color="#3B82F6" />
            </View>
            <View style={styles.transactionDetails}>
              <Text style={styles.transactionTitle}>{item.title}</Text>
              <Text style={styles.transactionDate}>{item.date}</Text>
            </View>
            <Text style={styles.transactionAmount}>-₹{item.amount}</Text>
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
  greeting: {
    color: '#94A3B8',
    fontSize: 14,
  },
  name: {
    color: '#F8FAFC',
    fontSize: 24,
    fontWeight: 'bold',
  },
  profileBtn: {
    backgroundColor: '#1E293B',
    padding: 10,
    borderRadius: 20,
  },
  balanceCard: {
    backgroundColor: '#3B82F6',
    borderRadius: 24,
    padding: 24,
    marginBottom: 30,
  },
  balanceLabel: {
    color: '#DBEAFE',
    fontSize: 14,
    marginBottom: 8,
  },
  balanceAmount: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: 'bold',
    marginBottom: 24,
  },
  balanceActions: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
    paddingTop: 16,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionText: {
    color: '#FFFFFF',
    marginLeft: 8,
    fontWeight: '600',
  },
  sectionTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  transactionIcon: {
    backgroundColor: '#0F172A',
    padding: 12,
    borderRadius: 12,
    marginRight: 16,
  },
  transactionDetails: {
    flex: 1,
  },
  transactionTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  transactionDate: {
    color: '#94A3B8',
    fontSize: 12,
  },
  transactionAmount: {
    color: '#EF4444',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
