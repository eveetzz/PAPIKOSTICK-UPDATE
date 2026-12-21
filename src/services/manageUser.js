import { db } from "../firebase";
import { collection, query, orderBy, limit, onSnapshot } from "firebase/firestore";

export const getUsers = (callback) => {
  const q = query(collection(db, "users"), orderBy("createdAt", "desc"));
  return onSnapshot(q, (snapshot) => {
    const users = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
    callback(users);
  });
};

export const getUserResults = (callback, maxResults) => {
  const constraints = [
    collection(db, "user_results"),
    orderBy("submittedAt", "desc"),
  ];
  if (maxResults) constraints.push(limit(maxResults));
  const q = query(...constraints);
  return onSnapshot(q, (snapshot) => {
    const userResults = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
    callback(userResults);
  });
};
