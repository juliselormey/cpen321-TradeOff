package com.example.cpen321application

import android.content.Context
import android.util.Log
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.NoCredentialException
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlin.coroutines.cancellation.CancellationException
import com.example.cpen321application.util.SessionManager
import com.example.cpen321application.notif.NotificationRegistration

data class GoogleSignInResult(val idToken: String, val displayName: String)

suspend fun googleSignIn(context: Context): GoogleSignInResult {
    val credentialManager = CredentialManager.create(context)
    val serverClientId = ApiConfiguration.googleClientId

    val googleIdOption = GetSignInWithGoogleOption.Builder(
        serverClientId = serverClientId
    ).build()

    val request = GetCredentialRequest.Builder().addCredentialOption(googleIdOption).build()

    try {
        val response = try {
            credentialManager.getCredential(request = request, context = context)
        } catch (e: NoCredentialException) {
            com.example.cpen321application.util.SafeDiagnostics.failure("Google account selection fallback")
            val fallbackOption = GetGoogleIdOption.Builder()
                .setFilterByAuthorizedAccounts(false)
                .setServerClientId(serverClientId)
                .build()
            val fallbackRequest = GetCredentialRequest.Builder()
                .addCredentialOption(fallbackOption)
                .build()
            credentialManager.getCredential(request = fallbackRequest, context = context)
        }

        val credential = response.credential

        Log.d("GOOGLE_DEBUG", "Credential type: ${credential.type}")

        if (credential is CustomCredential && credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
            val googleIdTokenCredential = GoogleIdTokenCredential.createFrom(credential.data)
            val firstName = googleIdTokenCredential.givenName ?: ""
            val lastName = googleIdTokenCredential.familyName ?: ""
            val fullname = if(lastName.isNotEmpty()) "$firstName $lastName" else firstName

            return GoogleSignInResult(idToken = googleIdTokenCredential.idToken, displayName = fullname)
        }

        throw IllegalStateException("Invalid credential type: ${credential.type}")

    } catch (e: GetCredentialCancellationException) {
        com.example.cpen321application.util.SafeDiagnostics.failure("Google sign-in cancelled")
        throw e
    } catch (e: GetCredentialException) {
        com.example.cpen321application.util.SafeDiagnostics.failure("Google credential", e)
        throw e
    }
}

internal sealed interface LoginOutcome {
    object Success : LoginOutcome
    class Failure(val message: String) : LoginOutcome
}

internal suspend fun attemptLogin(
    context: Context,
    apiService: ApiService,
    signIn: suspend (Context) -> GoogleSignInResult,
): LoginOutcome {
    return try {
        val signInResult = signIn(context)
        val response = apiService.loginWithGoogle(GoogleAuthRequest(signInResult.idToken))
        val body = response.body()

        if (response.isSuccessful && body != null) {
            SessionManager.saveToken(context, body.accessToken)
            NotificationRegistration.register(context)
            LoginOutcome.Success
        } else {
            com.example.cpen321application.util.SafeDiagnostics.failure("Google sign-in", status = response.code())
            LoginOutcome.Failure(com.example.cpen321application.util.userErrorForStatus(response.code(), "Could not sign you in. Please try again."))
        }
    } catch (e: CancellationException) {
        throw e
    } catch (_: GoogleIdTokenParsingException) {
        LoginOutcome.Failure("Could not read the Google credential. Please try signing in again.")
    } catch (e: GetCredentialException) {
        com.example.cpen321application.util.SafeDiagnostics.failure("Google credential", e)
        LoginOutcome.Failure("Google sign-in did not finish. Please try again and choose your account.")
    } catch (error: java.io.IOException) {
        com.example.cpen321application.util.SafeDiagnostics.failure("Sign-in connection", error)
        LoginOutcome.Failure(if (error is javax.net.ssl.SSLException)
            "A secure connection could not be established. Please try again later."
            else "Could not connect. Check your internet connection and try again.")
    } catch (_: com.google.gson.JsonParseException) {
        LoginOutcome.Failure("Could not read the sign-in response.")
    } catch (e: IllegalStateException) {
        com.example.cpen321application.util.SafeDiagnostics.failure("Sign-in response", e)
        LoginOutcome.Failure("Could not finish signing in. Please try again.")
    }
}
