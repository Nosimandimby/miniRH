import React from 'react';
import { Navigate } from 'react-router-dom';
import { getSession } from '../auth';

function PrivateRoute({ children, allowedRoles }) {
  const session = getSession();

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(session.role)) {
    return <Navigate to={`/${session.role}`} replace />;
  }

  return children;
}

export default PrivateRoute;