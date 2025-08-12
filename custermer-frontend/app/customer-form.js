// customer-form.js
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';

const API_BASE_URL = 'http://192.168.135.147:3000'; // Change this IP to your server's IP address

export default function CustomerFormScreen() {
    const { customerId } = useLocalSearchParams();
    const [customerName, setCustomerName] = useState('');
    const [customerEmail, setCustomerEmail] = useState('');
    const [mobileNumber, setMobileNumber] = useState('');
    const [address1, setAddress1] = useState('');
    const [address2, setAddress2] = useState('');
    const [address3, setAddress3] = useState('');
    const [panNumber, setPanNumber] = useState('');
    const [gstNumber, setGstNumber] = useState('');
    const [panFilePath, setPanFilePath] = useState('');
    const [gstFilePath, setGstFilePath] = useState('');
    const [panFile, setPanFile] = useState(null);
    const [gstFile, setGstFile] = useState(null);
    const [panFileName, setPanFileName] = useState('');
    const [gstFileName, setGstFileName] = useState('');

    const [loading, setLoading] = useState(false);
    const [formLoading, setFormLoading] = useState(true);
    const [panUploadSuccess, setPanUploadSuccess] = useState(false);
    const [gstUploadSuccess, setGstUploadSuccess] = useState(false);

    const [nameError, setNameError] = useState('');
    const [emailError, setEmailError] = useState('');
    const [mobileError, setMobileError] = useState('');
    const [addressError, setAddressError] = useState('');
    const [panError, setPanError] = useState('');
    const [gstError, setGstError] = useState('');
    const [generalError, setGeneralError] = useState('');

    const isEditing = !!customerId;

    useEffect(() => {
        if (isEditing) {
            const fetchCustomer = async () => {
                setFormLoading(true);
                try {
                    const response = await axios.get(`${API_BASE_URL}/customers/${customerId}`);
    
                    const customerData = response.data;
                    setCustomerName(customerData.customer_name || '');
                    setCustomerEmail(customerData.customer_email || '');
                    setMobileNumber(customerData.mobile_no || '');
               
                    setAddress1(customerData.address1 || '');
                    setAddress2(customerData.address2 || '');
                    setAddress3(customerData.address3 || '');
                    setPanNumber(customerData.pan_no || '');
                    setGstNumber(customerData.gst_no || '');
     
                    setPanFilePath(customerData.pan_file_path || '');
                    setGstFilePath(customerData.gst_file_path || '');
                    setPanFileName(customerData.pan_file_path ? customerData.pan_file_path.split('/').pop() : '');
                    setGstFileName(customerData.gst_file_path ? customerData.gst_file_path.split('/').pop() : '');
                } catch (err) {
                    console.error('Error fetching customer for edit:', err);
                    Alert.alert('Error', 'Failed to load customer data.');
                } finally {
                    setFormLoading(false);
                }
            };
            fetchCustomer();
        } else {
            setFormLoading(false);
        }
    }, [customerId, isEditing]);

    const validatePanNo = (pan) => {
        const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
        return panRegex.test(pan);
    };

    const validateGstNo = (gst) => {
        const gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        return gstRegex.test(gst);
    };

    const handleFilePick = async (fileType) => {
        try {
            const result = await DocumentPicker.getDocumentAsync({
                type: '*/*',
                copyToCacheDirectory: false,
            });
            if (result.canceled) {
                return;
            }

            const file = result.assets[0];

            const maxFileSizeMB = 5;
            const maxFileSizeBytes = maxFileSizeMB * 1024 * 1024;
            const allowedFileTypes = [
                'application/pdf',
                'image/jpeg',
                'image/png',
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                'application/vnd.ms-excel'
            ];
            
            if (!allowedFileTypes.includes(file.mimeType)) {
                Alert.alert('Invalid File Type', `Please select a PDF, JPG, PNG, or Excel file.`);
                return;
            }

            if (file.size > maxFileSizeBytes) {
                Alert.alert('File Too Large', `Please select a file smaller than ${maxFileSizeMB} MB.`);
                return;
            }

            if (fileType === 'pan') {
                setPanFile(file);
                setPanFilePath(file.uri);
                setPanFileName(file.name);
                setPanUploadSuccess(true);
                setTimeout(() => setPanUploadSuccess(false), 3000);
            } else if (fileType === 'gst') {
                setGstFile(file);
                setGstFilePath(file.uri);
                setGstFileName(file.name);
                setGstUploadSuccess(true);
                setTimeout(() => setGstUploadSuccess(false), 3000);
            }
        } catch (err) {
            console.error('Error picking document:', err);
            Alert.alert('Error', 'Failed to pick file.');
        }
    };
    
    const handleViewFile = (filePath) => {
        if (!filePath) {
            Alert.alert('Error', 'No file to view.');
            return;
        }

        const fileUrl = `${API_BASE_URL}/uploads/${filePath}`;
        console.log('Attempting to view file at URL:', fileUrl);
        
        Linking.openURL(fileUrl).catch(err => {
            console.error('Failed to open URL:', err);
            Alert.alert('Error', 'Could not open file. Please check your network and server connection.');
        });
    };
    
    const handleDownloadFile = async (filePath) => {
        if (!filePath) return;
        const fileUrl = `${API_BASE_URL}/uploads/${filePath}`;
    
        try {
            const filename = filePath.split('/').pop();
            const localUri = FileSystem.documentDirectory + filename;
            
            const { uri } = await FileSystem.downloadAsync(fileUrl, localUri);
    
            Alert.alert('Download Complete', 'The file has been downloaded. You can now open or share it.');
            await Sharing.shareAsync(uri);
            
        } catch (error) {
            console.error('Download failed:', error);
            Alert.alert('Error', 'Failed to download file.');
        }
    };

    const handleSubmit = async () => {
        setLoading(true);
        setNameError('');
        setEmailError('');
        setMobileError('');
        setAddressError('');
        setPanError('');
        setGstError('');
        setGeneralError('');

        let isValid = true;
        if (!customerName) { setNameError('Customer name is required.'); isValid = false;
        }
        if (!customerEmail) { setEmailError('Email is required.'); isValid = false;
        }
        if (!mobileNumber) { setMobileError('Mobile number is required.'); isValid = false;
        }
        if (!address1) { setAddressError('Address Line 1 is required.'); isValid = false;
        }
        if (panNumber && !validatePanNo(panNumber)) { setPanError('Invalid PAN number format.'); isValid = false;
        }
        if (gstNumber && !validateGstNo(gstNumber)) { setGstError('Invalid GST number format.'); isValid = false;
        }

        if (!isValid) {
            setLoading(false);
            return;
        }

        const formData = new FormData();
        formData.append('customer_name', customerName);
        formData.append('customer_email', customerEmail);
        formData.append('mobile_no', mobileNumber);
        formData.append('address1', address1);
        formData.append('address2', address2);
        formData.append('address3', address3);
        formData.append('pan_no', panNumber);
        formData.append('gst_no', gstNumber);
        if (panFile) {
            formData.append('panFile', {
                uri: panFile.uri,
                name: panFile.name,
                type: panFile.mimeType
            });
        }
        if (gstFile) {
            formData.append('gstFile', {
                uri: gstFile.uri,
                name: gstFile.name,
                type: gstFile.mimeType
            });
        }
        
        try {
            const duplicateCheckPayload = {
                customer_email: customerEmail,
                mobile_no: mobileNumber,
                pan_no: panNumber,
                gst_no: gstNumber,
                exclude_customer_id: isEditing ? customerId : null,
            };
            await axios.post(`${API_BASE_URL}/customers/check-duplicates`, duplicateCheckPayload);
            if (isEditing) {
                await axios.put(`${API_BASE_URL}/customers/${customerId}`, formData, {
                    headers: {
                        'Content-Type': 'multipart/form-data',
                    },
                });
                Alert.alert('Success', 'Customer updated successfully!');
            } else {
                await axios.post(`${API_BASE_URL}/customers`, formData, {
                    headers: {
                        'Content-Type': 'multipart/form-data',
                    },
                });
                Alert.alert('Success', 'Customer added successfully!');
            }
            router.back();
        } catch (err) {
            console.error('Error submitting form:', err.response?.data || err);
            const errorMessage = err.response?.data?.message || 'Something went wrong. Please try again.';
            if (err.response?.data?.duplicates) {
                const duplicates = err.response.data.duplicates;
                if (duplicates.customer_email) setEmailError(duplicates.customer_email);
                if (duplicates.mobile_no) setMobileError(duplicates.mobile_no);
                if (duplicates.pan_no) setPanError(duplicates.pan_no);
                if (duplicates.gst_no) setGstError(duplicates.gst_no);
            }
            setGeneralError(errorMessage);
            Alert.alert('Error', errorMessage);
        } finally {
            setLoading(false);
        }
    };
    if (formLoading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#007bff" />
            </View>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollContent}>
                <Text style={styles.headerText}>{isEditing ? 'Update Customer' : 'Add New Customer'}</Text>
                {generalError ? <Text style={styles.generalErrorText}>{generalError}</Text> : null}
                <TextInput style={[styles.input, nameError && styles.inputError]} placeholder="Customer Name *" value={customerName} onChangeText={setCustomerName} />
                {nameError ? <Text style={styles.errorText}>{nameError}</Text> : null}
                <TextInput style={[styles.input, emailError && styles.inputError]} placeholder="Customer Email *" value={customerEmail} onChangeText={setCustomerEmail} keyboardType="email-address" />
                {emailError ? <Text style={styles.errorText}>{emailError}</Text> : null}
                <TextInput style={[styles.input, mobileError && styles.inputError]} placeholder="Mobile Number *" value={mobileNumber} onChangeText={setMobileNumber} keyboardType="phone-pad" />
                {mobileError ? <Text style={styles.errorText}>{mobileError}</Text> : null}
                <TextInput style={[styles.input, addressError && styles.inputError]} placeholder="Address Line 1 *" value={address1} onChangeText={setAddress1} />
                {addressError ? <Text style={styles.errorText}>{addressError}</Text> : null}
                <TextInput style={styles.input} placeholder="Address Line 2" value={address2} onChangeText={setAddress2} />
                <TextInput style={styles.input} placeholder="Address Line 3" value={address3} onChangeText={setAddress3} />
                <Text style={styles.sectionTitle}>PAN Details</Text>
                <TextInput style={[styles.input, panError && styles.inputError]} placeholder="PAN Number" value={panNumber} onChangeText={setPanNumber} autoCapitalize="characters" />
                {panError ? <Text style={styles.errorText}>{panError}</Text> : null}
                <View style={styles.fileRow}>
                    <TouchableOpacity style={styles.fileButton} onPress={() => handleFilePick('pan')}>
                        <Ionicons name="cloud-upload-outline" size={20} color="#fff" />
                        <Text style={styles.fileButtonText}>Upload PAN File</Text>
                    </TouchableOpacity>
                    {panFileName ? (
                        <>
                            <Text style={styles.fileNameText}>{panFileName}</Text>
                            {panUploadSuccess && <Ionicons name="checkmark-circle" size={20} color="#28a745" />}
                        </>
                    ) : null}
                </View>
                <View style={styles.fileButtonContainer}>
                    {(panFile || panFilePath) && (
                        <>
                            <TouchableOpacity style={[styles.fileButton, { backgroundColor: '#17a2b8' }]} onPress={() => handleViewFile(panFilePath)}>
                                <Ionicons name="eye-outline" size={20} color="#fff" />
                                <Text style={styles.fileButtonText}>View</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.fileButton, { backgroundColor: '#007bff' }]} onPress={() => handleDownloadFile(panFilePath)}>
                                <Ionicons name="download-outline" size={20} color="#fff" />
                                <Text style={styles.fileButtonText}>Download</Text>
                            </TouchableOpacity>
                        </>
                    )}
                </View>
                <Text style={styles.sectionTitle}>GST Details</Text>
                <TextInput style={[styles.input, gstError && styles.inputError]} placeholder="GST Number" value={gstNumber} onChangeText={setGstNumber} autoCapitalize="characters" />
                {gstError ? <Text style={styles.errorText}>{gstError}</Text> : null}
                <View style={styles.fileRow}>
                    <TouchableOpacity style={styles.fileButton} onPress={() => handleFilePick('gst')}>
                        <Ionicons name="cloud-upload-outline" size={20} color="#fff" />
                        <Text style={styles.fileButtonText}>Upload GST File</Text>
                    </TouchableOpacity>
                    {gstFileName ? (
                        <>
                            <Text style={styles.fileNameText}>{gstFileName}</Text>
                            {gstUploadSuccess && <Ionicons name="checkmark-circle" size={20} color="#28a745" />}
                        </>
                    ) : null}
                </View>
                <View style={styles.fileButtonContainer}>
                    {(gstFile || gstFilePath) && (
                        <>
                            <TouchableOpacity style={[styles.fileButton, { backgroundColor: '#17a2b8' }]} onPress={() => handleViewFile(gstFilePath)}>
                                <Ionicons name="eye-outline" size={20} color="#fff" />
                                <Text style={styles.fileButtonText}>View</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.fileButton, { backgroundColor: '#007bff' }]} onPress={() => handleDownloadFile(gstFilePath)}>
                                <Ionicons name="download-outline" size={20} color="#fff" />
                                <Text style={styles.fileButtonText}>Download</Text>
                            </TouchableOpacity>
                        </>
                    )}
                </View>
                <TouchableOpacity style={styles.submitButton} onPress={handleSubmit} disabled={loading}>
                    {loading ? (
                        <ActivityIndicator color="#fff" />
                    ) : (
                        <Text style={styles.submitButtonText}>{isEditing ? 'Update Customer' : 'Add Customer'}</Text>
                    )}
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
}
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f0f4f7' },
    scrollContent: { padding: 20 },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    headerText: { fontSize: 24, fontWeight: 'bold', marginBottom: 20, textAlign: 'center' },
    input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10, marginBottom: 15 },
    inputError: { borderColor: 'red' },
    errorText: { color: 'red', fontSize: 12, marginBottom: 5, marginTop: -10 },
    generalErrorText: { color: 'red', fontSize: 16, marginBottom: 10, textAlign: 'center' },
    submitButton: { backgroundColor: '#99b723ff', padding: 15, borderRadius: 8, alignItems: 'center' },
    submitButtonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
    sectionTitle: { fontSize: 18, fontWeight: 'bold', marginTop: 10, marginBottom: 5 },
    fileRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
    fileNameText: { flex: 1, marginLeft: 10, fontStyle: 'italic', color: '#555' },
    fileButtonContainer: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 15, },
    fileButton: { flexDirection: 'row', backgroundColor: '#6c757d', padding: 10, borderRadius: 5, alignItems: 'center' },
    fileButtonText: { color: '#fff', marginLeft: 5 },
});