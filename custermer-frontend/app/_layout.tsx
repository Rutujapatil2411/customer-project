
import { Stack } from 'expo-router';

export default function RootLayout() {
  return (
    <Stack>
      {/* Set the Customers List screen as the initial route for this project */}
      <Stack.Screen name="customers" options={{ headerShown: false, title: 'Customer List' }} />
      {/* The Customer Form screen (for Add/Edit) */}
      <Stack.Screen name="customer-form" options={{ headerShown: false, title: 'Customer Form' }} />
      {
        
      }
    </Stack>
  );
}
