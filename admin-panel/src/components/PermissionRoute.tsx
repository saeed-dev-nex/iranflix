import { Box, Button, Typography } from '@mui/material';
import { Link, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import type { RootState } from '../store';
import { hasPermission } from '../utils/auth';

/**
 * Route-level permission guard (H5). Menu filtering alone let any
 * authenticated role open /plans, /financial, /settings etc. by direct URL;
 * unauthorized roles now get a 403 view instead of the mounted page.
 * Server-side restrictTo remains the real enforcement.
 */
const PermissionRoute = ({ permission }: { permission: string }) => {
  const { user } = useSelector((state: RootState) => state.auth);

  if (!hasPermission(user, permission)) {
    return (
      <Box sx={{ p: 6, textAlign: 'center' }}>
        <Typography variant='h4' gutterBottom>
          ۴۰۳ — دسترسی غیرمجاز
        </Typography>
        <Typography color='text.secondary' sx={{ mb: 3 }}>
          نقش شما اجازه دسترسی به این بخش را ندارد.
        </Typography>
        <Button component={Link} to='/' variant='contained'>
          بازگشت به داشبورد
        </Button>
      </Box>
    );
  }

  return <Outlet />;
};

export default PermissionRoute;
