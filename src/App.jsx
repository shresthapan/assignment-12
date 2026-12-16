import './App.css';
import React, { useEffect, useState } from 'react';
import { configureStore, createSlice, createAsyncThunk, createEntityAdapter, createSelector } from '@reduxjs/toolkit';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { Box, Grid, Card, CardContent, CardMedia, Typography, TextField, Button, Select, MenuItem, FormControl, InputLabel, AppBar, Toolbar, Drawer, List, ListItem, ListItemText, Divider, Chip, CircularProgress, Alert } from '@mui/material';

// ===== Custom Middleware - Action Logging =====
const loggerMiddleware = store => next => action => {
  console.log('Dispatching:', action.type, action.payload);
  return next(action);
};

// ===== Entity Adapter - Normalize Products =====
const productsAdapter = createEntityAdapter();
const initialProducts = productsAdapter.getInitialState({ loading: false, error: null });

export const fetchProducts = createAsyncThunk('products/fetch', async () => {
  const res = await fetch('https://fakestoreapi.com/products');
  return await res.json();
});

const productsSlice = createSlice({
  name: 'products',
  initialState: initialProducts,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (s) => { s.loading = true; s.error = null; })
      .addCase(fetchProducts.fulfilled, (s, a) => { s.loading = false; productsAdapter.setAll(s, a.payload); })
      .addCase(fetchProducts.rejected, (s, a) => { s.loading = false; s.error = a.error.message; });
  }
});
export const { selectAll: selectAllProducts } = productsAdapter.getSelectors(s => s.products);

// ===== Memoized Selectors =====
const selectCartItems = s => s.cart.items;
export const selectCartTotal = createSelector([selectCartItems], (items) => items.reduce((sum, i) => sum + i.price * i.qty, 0));
export const selectCartCount = createSelector([selectCartItems], (items) => items.reduce((a, i) => a + i.qty, 0));

// ===== Cart Slice =====
const savedCart = JSON.parse(localStorage.getItem('cart') || '[]');
const cartSlice = createSlice({
  name: 'cart',
  initialState: { items: savedCart },
  reducers: {
    addToCart: (s, a) => { const f = s.items.find(i => i.id === a.payload.id); if (f) f.qty += 1; else s.items.push({ ...a.payload, qty: 1 }); localStorage.setItem('cart', JSON.stringify(s.items)); },
    removeFromCart: (s, a) => { s.items = s.items.filter(i => i.id !== a.payload); localStorage.setItem('cart', JSON.stringify(s.items)); },
    updateQty: (s, a) => { const f = s.items.find(i => i.id === a.payload.id); if (f) f.qty = Math.max(1, a.payload.qty); localStorage.setItem('cart', JSON.stringify(s.items)); },
    clearCart: (s) => { s.items = []; localStorage.removeItem('cart'); }
  }
});

// ===== Auth Slice =====
const authSlice = createSlice({
  name: 'auth',
  initialState: { user: JSON.parse(localStorage.getItem('user') || 'null') },
  reducers: {
    login: (s, a) => { s.user = { email: a.payload }; localStorage.setItem('user', JSON.stringify(s.user)); },
    logout: (s) => { s.user = null; localStorage.removeItem('user'); }
  }
});

const { addToCart, removeFromCart, updateQty, clearCart } = cartSlice.actions;
const { login, logout } = authSlice.actions;

const store = configureStore({
  reducer: { products: productsSlice.reducer, cart: cartSlice.reducer, auth: authSlice.reducer },
  middleware: (getDefault) => getDefault().concat(loggerMiddleware)
});

function Shop() {
  const dispatch = useDispatch();
  const items = useSelector(selectAllProducts);
  const { loading, error } = useSelector(s => s.products);
  const cart = useSelector(selectCartItems);
  const cartCount = useSelector(selectCartCount);
  const subtotalMemo = useSelector(selectCartTotal);
  const user = useSelector(s => s.auth.user);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('none');
  const [cartOpen, setCartOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [ordered, setOrdered] = useState(false);

  useEffect(() => { dispatch(fetchProducts()); }, [dispatch]);

  const cats = ['All', ...new Set(items.map(p => p.category))];
  let filtered = items.filter(p => p.title.toLowerCase().includes(search.toLowerCase()) && (category === 'All' || p.category === category));
  if (sort === 'low') filtered = [...filtered].sort((a, b) => a.price - b.price);
  if (sort === 'high') filtered = [...filtered].sort((a, b) => b.price - a.price);
  if (sort === 'rating') filtered = [...filtered].sort((a, b) => b.rating.rate - a.rating.rate);

  const subtotal = subtotalMemo;
  const discount = subtotal > 100 ? subtotal * 0.1 : 0;
  const tax = (subtotal - discount) * 0.08;
  const total = subtotal - discount + tax;

  return (
    <Box sx={{ bgcolor: '#f5f5f5', minHeight: '100vh' }}>
      <AppBar position="sticky"><Toolbar>
        <Typography variant="h6" sx={{ flexGrow: 1 }}>🛍️ Redux Store - Assignment 12</Typography>
        {user ? <><Chip label={user.email} color="secondary" sx={{ mr: 1 }} /><Button color="inherit" onClick={() => dispatch(logout())}>Logout</Button></>
        : <><TextField size="small" placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} sx={{ bgcolor: 'white', borderRadius: 1, mr: 1 }} />
        <Button color="inherit" variant="outlined" onClick={() => email && dispatch(login(email))}>Login</Button></>}
        <Button color="inherit" onClick={() => setCartOpen(true)}>🛒 Cart ({cartCount}) - ${total.toFixed(2)}</Button>
      </Toolbar></AppBar>
      <Box sx={{ p: 3 }}>
        <Typography variant="h5" sx={{ mb: 2, fontWeight: 'bold' }}>Products - Fake Store API (Redux Toolkit + EntityAdapter)</Typography>
        {ordered && <Alert severity="success" sx={{ mb: 2 }}>✅ Order Placed Successfully!</Alert>}
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} md={5}><TextField fullWidth label="Search Products..." value={search} onChange={e => setSearch(e.target.value)} /></Grid>
          <Grid item xs={6} md={3}><FormControl fullWidth><InputLabel>Category</InputLabel><Select value={category} label="Category" onChange={e => setCategory(e.target.value)}>{cats.map(c => <MenuItem key={c} value={c}>{c}</MenuItem>)}</Select></FormControl></Grid>
          <Grid item xs={6} md={4}><FormControl fullWidth><InputLabel>Sort By</InputLabel><Select value={sort} label="Sort By" onChange={e => setSort(e.target.value)}><MenuItem value="none">Default</MenuItem><MenuItem value="low">Price: Low to High</MenuItem><MenuItem value="high">Price: High to Low</MenuItem><MenuItem value="rating">Top Rated</MenuItem></Select></FormControl></Grid>
        </Grid>
        {loading ? <Box sx={{ textAlign: 'center', mt: 5 }}><CircularProgress /><Typography>Loading Products...</Typography></Box> :
        <Grid container spacing={2}>
          {filtered.map(p => (
            <Grid item xs={12} sm={6} md={4} lg={3} key={p.id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardMedia component="img" image={p.image} sx={{ height: 180, objectFit: 'contain', p: 1 }} />
                <CardContent sx={{ flexGrow: 1 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 'bold', height: 50, overflow: 'hidden' }}>{p.title}</Typography>
                  <Chip label={p.category} size="small" sx={{ mb: 1 }} />
                  <Typography>⭐ {p.rating?.rate} ({p.rating?.count})</Typography>
                  <Typography variant="h6" color="primary">${p.price}</Typography>
                </CardContent>
                <Button variant="contained" sx={{ m: 1 }} onClick={() => dispatch(addToCart(p))}>Add to Cart</Button>
              </Card>
            </Grid>
          ))}
        </Grid>}
      </Box>
      <Drawer anchor="right" open={cartOpen} onClose={() => setCartOpen(false)}>
        <Box sx={{ width: 350, p: 2 }}>
          <Typography variant="h6">Your Cart</Typography><Divider sx={{ my: 1 }} />
          {cart.length === 0 ? <Typography>Cart is empty.</Typography> :
          <List>{cart.map(i => (
            <ListItem key={i.id} divider>
              <ListItemText primary={i.title.slice(0, 30)} secondary={`$${i.price} x ${i.qty} = $${(i.price * i.qty).toFixed(2)}`} />
              <Button onClick={() => dispatch(updateQty({ id: i.id, qty: i.qty - 1 }))}>-</Button>
              <Typography>{i.qty}</Typography>
              <Button onClick={() => dispatch(updateQty({ id: i.id, qty: i.qty + 1 }))}>+</Button>
              <Button color="error" onClick={() => dispatch(removeFromCart(i.id))}>X</Button>
            </ListItem>
          ))}</List>}
          <Box sx={{ mt: 2 }}>
            <Typography>Subtotal: ${subtotal.toFixed(2)}</Typography>
            <Typography>Discount (10% over $100): -${discount.toFixed(2)}</Typography>
            <Typography>Tax (8%): ${tax.toFixed(2)}</Typography>
            <Typography variant="h6">Final Total: ${total.toFixed(2)}</Typography>
            <Button fullWidth variant="contained" sx={{ mt: 2 }} disabled={cart.length === 0} onClick={() => { setOrdered(true); dispatch(clearCart()); setTimeout(() => setOrdered(false), 4000); }}>Checkout - Place Order</Button>
            <Typography variant="caption" display="block" sx={{ mt: 1 }}>Refresh korleo Cart thakbe - Persist kora ache.</Typography>
          </Box>
        </Box>
      </Drawer>
    </Box>
  );
}
export default function App() { return <Provider store={store}><Shop /></Provider>; }
