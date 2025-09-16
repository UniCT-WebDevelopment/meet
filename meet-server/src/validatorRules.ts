export default {
  signUpRules: {
    username: "required",
    password: "required|min:5|max:18",
  },
  signInRules: {
    username: "required",
    password: "required",
  },
};
