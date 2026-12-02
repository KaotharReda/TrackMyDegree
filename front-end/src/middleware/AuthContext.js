// src/AuthContext.js
import React, {createContext, useEffect, useState} from 'react';

export const AuthContext = createContext();

const pictureEndpoint =
    `${process.env.REACT_APP_SERVER}/appUser/profile-picture`;

function readImage(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}


export const AuthProvider = ({children}) => {
  const [isLoggedIn, setIsLoggedIn] = useState(false); 
  const [user, setUser] =  useState(null); 
  const [loading, setLoading] = useState(true);

  // Shared profile picture state
  const [pictureRecord, setPictureRecord] = useState(null);
  const [pictureStatus, setPictureStatus] = useState(null);

  const userId = user?.id;

  const profilePicture =
      isLoggedIn && pictureRecord?.userId === userId
          ? pictureRecord?.url ?? null
          : null;

  const profilePictureLoading =
      Boolean(isLoggedIn && userId) &&
      pictureStatus?.userId !== userId;

  const profilePictureError =
      pictureStatus?.userId === userId
          ? pictureStatus?.error || ''
          : '';

  const setProfilePicture = (url) => {
    if (userId) {
      setPictureRecord({ userId, url });
    }
  };

  // Verify existing session
  useEffect(() => {
    const verifySession = async () => {
      try {
        const response = await fetch(
          `${process.env.REACT_APP_SERVER}/session/refresh`,
          {
            method: 'GET',
            credentials: 'include'
          }
        );

        if (response.ok) {
          const userData = await response.json();

          setIsLoggedIn(true);
          setUser(userData);
        } else {
          setIsLoggedIn(false);
          setUser(null);
        }
      } 
      catch (error) {
        console.error('Session verification failed:', error);
        setIsLoggedIn(false);
        setUser(null);
      }
      finally {
        setLoading(false); // Set loading to false after checking
      }
    };
  
    verifySession();
  }, []);


  useEffect(() => {
    setPictureRecord(null);
    setPictureStatus(null);

    if (!isLoggedIn || !userId) return;

    const abort = new AbortController();

    async function loadProfilePicture() {
      try {
        const response = await fetch(pictureEndpoint, {
          credentials: 'include',
          cache: 'no-store',
          signal: abort.signal,
        });

        if (response.status === 404) {
          return;
        }

        if (!response.ok) {
          throw new Error(
              `Could not load picture (${response.status})`
          );
        }

        const picture = await readImage(
            await response.blob()
        );

        if (!abort.signal.aborted) {
          setPictureRecord({
            userId,
            url: picture,
          });
        }
      } catch (error) {
        if (!abort.signal.aborted) {
          console.error(
              'Profile picture loading failed:',
              error
          );
          setPictureStatus({
            userId,
            error: error.message,
          });
        }
      } finally {
        if (!abort.signal.aborted) {
          setPictureStatus(previous =>
              previous?.userId === userId
                  ? previous
                  : { userId, error: '' }
          );
        }
      }
    }

    loadProfilePicture();

    return () => abort.abort();
  }, [isLoggedIn, userId]);

  const login = (userData) => {
    setUser(userData);
    setIsLoggedIn(true);
  };

  const logout = () => {
    const destroySession = async () => {
      try {
        const response = await fetch(
          `${process.env.REACT_APP_SERVER}/session/destroy`,
          {
            method: 'GET',
            credentials: 'include'
          }
        );

        if(!response.ok) {
          throw new Error();
        }
      } 
      catch (error) {
        console.error('Session destruction failed:', error);
      }
      finally {
        setIsLoggedIn(false);
        setUser(null);
      }
    };

    destroySession();
  };

  return (
      <AuthContext.Provider value={{isLoggedIn, login, logout, user, loading, profilePicture, setProfilePicture, profilePictureLoading, profilePictureError,}}>
        {children}
      </AuthContext.Provider>
  );
};

