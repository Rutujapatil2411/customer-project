//customer.js
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import * as FileSystem from 'expo-file-system';
import { Link, useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    RefreshControl,
    SafeAreaView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';

const API_BASE_URL = 'http://192.168.135.147:3000';

export default function CustomersScreen() {
    const [customers, setCustomers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    const fetchCustomers = async (search = '') => {
        setLoading(true);
        setError('');
        try {
            const response = await axios.get(`${API_BASE_URL}/customers`, {
                params: { search }
            });
            setCustomers(response.data);
        } catch (err) {
            console.error('Error fetching customers:', err);
            setError('Failed to fetch customers. Please check the server connection.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            fetchCustomers(searchQuery);
            // By returning a cleanup function, we ensure this effect runs every time
            // the screen is focused, without depending on searchQuery.
            return () => {};
        }, []) // The empty dependency array ensures it only runs on focus
    );

    const onRefresh = () => {
        setRefreshing(true);
        fetchCustomers(searchQuery);
    };

    const handleSearch = () => {
        fetchCustomers(searchQuery);
    };

    const handleReset = () => {
        setSearchQuery('');
        fetchCustomers('');
    };

    const handleDownload = async (fileType) => {
        try {
            const endpoint = fileType === 'pdf' ? '/customers/export/pdf' : '/customers/export/excel';
            const filename = fileType === 'pdf' ? 'customers.pdf' : 'customers.xlsx';
            const fileUri = FileSystem.documentDirectory + filename;

            const { uri } = await FileSystem.downloadAsync(
                `${API_BASE_URL}${endpoint}`,
                fileUri,
                { headers: { Accept: 'application/octet-stream' } }
            );

            await Sharing.shareAsync(uri);
        } catch (error) {
            console.error(`Error downloading ${fileType}:`, error);
            Alert.alert('Error', `Failed to download ${fileType}. Please try again.`);
        }
    };

    const handleDeleteCustomer = (customerId) => {
        Alert.alert(
            "Delete Customer",
            "Are you sure you want to delete this customer?",
            [{ text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    onPress: async () => {
                        setLoading(true);
                        try {
                            await axios.delete(`${API_BASE_URL}/customers/${customerId}`);
                            Alert.alert('Success', 'Customer deleted successfully!');
                            fetchCustomers(searchQuery);
                        } catch (err) {
                            console.error('Error deleting customer:', err);
                            Alert.alert('Error', 'Failed to delete customer.');
                        } finally {
                            setLoading(false);
                        }
                    },
                    style: "destructive",
                },
            ],
        );
    };

    const renderItem = ({ item }) => (
        <View style={styles.tableRow}>
            <Text style={[styles.tableCell, { flex: 0.5 }]}>{item.customer_id}</Text>
            <Text style={[styles.tableCell, { flex: 2 }]}>{item.customer_name}</Text>
            <Text style={[styles.tableCell, { flex: 1.5 }]}>{item.pan_no || 'N/A'}</Text>
            <Text style={[styles.tableCell, { flex: 1.5 }]}>{item.mobile_no || 'N/A'}</Text>
            <Text style={[styles.tableCell, { flex: 2 }]}>{item.address1 || 'N/A'}</Text>
            <Text style={[styles.tableCell, { flex: 1.5 }]}>{item.status === 'Y' ? 'Yes' : 'No'}</Text>
            <View style={[styles.tableCell, { flex: 1.5, flexDirection: 'row', justifyContent: 'space-around' }]}>
                <Link href={{ pathname: "/customer-form", params: { customerId: item.customer_id } }} asChild>
                    <TouchableOpacity style={styles.actionButton}>
                        <Ionicons name="create-outline" size={20} color="blue" />
                    </TouchableOpacity>
                </Link>
                <TouchableOpacity onPress={() => handleDeleteCustomer(item.customer_id)} style={styles.actionButton}>
                    <Ionicons name="trash-outline" size={20} color="red" />
                </TouchableOpacity>
            </View>
        </View>
    );

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.title}>Customer Master</Text>
                <Link href="/customer-form" asChild>
                    <TouchableOpacity style={styles.newEntryButton}>
                        <Ionicons name="add" size={24} color="#fff" />
                        <Text style={styles.newEntryButtonText}>New Entry</Text>
                    </TouchableOpacity>
                </Link>
            </View>
            <View style={styles.searchContainer}>
                <TextInput
                    style={styles.searchInput}
                    placeholder="Search by Customer ID, Name, or GST No."
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                />
                <View style={styles.buttonRow}>
                    <TouchableOpacity style={styles.searchButton} onPress={handleSearch}>
                        <Ionicons name="search" size={20} color="#fff" />
                        <Text style={styles.searchButtonText}>Search</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.resetButton} onPress={handleReset}>
                        <Ionicons name="refresh-circle-outline" size={20} color="#fff" />
                        <Text style={styles.resetButtonText}>Reset</Text>
                    </TouchableOpacity>
                </View>
            </View>
            <View style={styles.downloadButtons}>
                <TouchableOpacity onPress={() => handleDownload('pdf')} style={[styles.downloadButton, { backgroundColor: '#dc3545' }]}>
                    <Ionicons name="document-text-outline" size={20} color="#fff" />
                    <Text style={styles.downloadButtonText}>Export to PDF</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handleDownload('excel')} style={[styles.downloadButton, { backgroundColor: '#28a745' }]}>
                    <Ionicons name="download-outline" size={20} color="#fff" />
                    <Text style={styles.downloadButtonText}>Download Excel</Text>
                </TouchableOpacity>
            </View>
            {loading && !refreshing ? (
                <ActivityIndicator size="large" color="#007bff" style={styles.loading} />
            ) : error ? (
                <Text style={styles.errorText}>{error}</Text>
            ) : (
                <View style={styles.table}>
                    <View style={styles.tableHeader}>
                        <Text style={[styles.tableHeaderCell, { flex: 0.5 }]}>Sr No</Text>
                        <Text style={[styles.tableHeaderCell, { flex: 2 }]}>Customer Name</Text>
                        <Text style={[styles.tableHeaderCell, { flex: 1.5 }]}>PAN No</Text>
                        <Text style={[styles.tableHeaderCell, { flex: 1.5 }]}>Mobile No</Text>
                        <Text style={[styles.tableHeaderCell, { flex: 2 }]}>Address</Text>
                        <Text style={[styles.tableHeaderCell, { flex: 1.5 }]}>Status</Text>
                        <Text style={[styles.tableHeaderCell, { flex: 1.5 }]}>Action</Text>
                    </View>
                    <FlatList
                        data={customers}
                        renderItem={renderItem}
                        keyExtractor={(item) => item.customer_id.toString()}
                        refreshControl={
                            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                        }
                    />
                </View>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create(
    
    {

    container:
     {
         flex: 1,
          backgroundColor: '#f0f4f7',
             padding: 15
         },

    header:
     {
        flexDirection: 'row',
         justifyContent: 'space-between',
         
 alignItems: 'center',
         marginBottom: 20
         },

    title:
     {
         fontSize: 24,
          fontWeight: 'bold',
             color: '#333'
         },

         newEntryButton:
         {
         
     flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: '#007bff',
               paddingVertical: 8,
               paddingHorizontal: 12,
                borderRadius: 5
             },

 
    newEntryButtonText:
    {
         marginLeft: 5,
          fontSize: 16,
           fontWeight: 'bold',
           color: '#fff'
         },
    
         downloadButtons: {
             flexDirection: 'row',
             justifyContent: 'space-around',
             marginBottom: 20,
         },
         downloadButton: {
             flexDirection: 'row',
             paddingVertical: 10,
             paddingHorizontal: 15,
             borderRadius: 8,
             alignItems: 'center',
         },
         downloadButtonText: {
             color: '#fff',
             marginLeft: 5,
             fontWeight: 'bold',
         },
         searchContainer:
         {
             marginBottom: 20
 
         },

    searchInput:
    {
        height: 45,
         borderColor: '#ccc',
         borderWidth: 1,
          borderRadius: 8,
          paddingHorizontal: 15,
           marginBottom: 10
           },

           
    buttonRow:
         {
             flexDirection: 'row',
              justifyContent: 'space-between'
             },

    searchButton:
    { flex: 1,
          flexDirection: 'row',
          backgroundColor: '#28a745',
          padding: 12,
    
          borderRadius: 8,
          justifyContent: 'center',
          marginRight: 10
         },

    searchButtonText:
     {
        color: '#fff',
        fontSize: 16,
         fontWeight: 'bold',
         marginLeft: 5
        
 },

         resetButton:
         { flex: 1,
               flexDirection: 'row',
               backgroundColor: '#dc3545',
                padding: 12,
                borderRadius: 8,
                justifyContent:
 'center'
             },

    resetButtonText:
     {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
         marginLeft: 5
         },

    loading:
     {
         marginTop: 50
         },
 
    
         errorText:
          
         {
             textAlign: 'center',
             color: 'red',
              fontSize: 16,
              marginTop: 20
            
 },

    table:
     { borderWidth: 1,
          borderColor: '#ddd',
          borderRadius: 8,
          overflow: 'hidden'
          },

    tableHeader:
     {
         flexDirection: 'row',
          backgroundColor: '#f8f9fa',
          paddingVertical: 12,
     
      borderBottomWidth: 1,
          borderColor: '#ddd'
         },

         tableHeaderCell:
         {
             fontWeight: 'bold',
             fontSize: 14,
              textAlign: 'center'
            
 },

    tableRow:
     {
        flexDirection: 'row',
        paddingVertical: 10,
          borderBottomWidth: 1,
          borderColor: '#eee',
          alignItems: 'center'
          },

    tableCell:
     {
        fontSize: 14,
         textAlign:
 'center'
         },
         
    actionButton: { padding: 5 },
});
