import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { isAdminEmail } from '../constants/admins';
import { supabase } from '../lib/supabase';

const C = { background:'#F8F7F2', white:'#FFFFFF', green:'#647761', lightGreen:'#E5EBDD', text:'#354638', secondary:'#85877D', border:'#EAEAE3', error:'#C65C5C' };

export default function LoginScreen() {
  const router = useRouter();
  const [isRegister,setIsRegister]=useState(false);
  const [asAdmin,setAsAdmin]=useState(false);
  const [name,setName]=useState(''); const [username,setUsername]=useState('');
  const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
  const [confirmPassword,setConfirmPassword]=useState('');
  const [loading,setLoading]=useState(false); const [message,setMessage]=useState('');
  const [error,setError]=useState(false);
  function showMessage(text:string,isError=false){setMessage(text);setError(isError);}

  async function handleSubmit(){
    setMessage('');
    if(!email.trim()||!password){showMessage('Preencha o e-mail e a senha.',true);return;}
    if(password.length<8){showMessage('A senha precisa ter pelo menos 8 caracteres.',true);return;}
    if(asAdmin&&!isAdminEmail(email)){showMessage('Este e-mail não tem permissão de administrador.',true);return;}
    if(isRegister){
      if(!name.trim()||!username.trim()){showMessage('Preencha seu nome e nome de usuário.',true);return;}
      if(password!==confirmPassword){showMessage('As senhas não coincidem.',true);return;}
    }
    setLoading(true);
    try{
      if(isRegister){
        const {data,error}=await supabase.auth.signUp({email:email.trim().toLowerCase(),password,options:{data:{display_name:name.trim(),username:username.trim().toLowerCase()}}});
        if(error)throw error;
        showMessage(data.session?'Conta criada com sucesso!':'Cadastro realizado! Confira seu e-mail para confirmar a conta.');
      }else{
        const {data,error}=await supabase.auth.signInWithPassword({email:email.trim().toLowerCase(),password});
        if(error)throw error;
        if(asAdmin&&isAdminEmail(data.user.email)){router.replace('/admin');return;}
        showMessage('Login realizado com sucesso!');
      }
    }catch(err:any){showMessage(err.message||'Não foi possível realizar a operação.',true);}
    finally{setLoading(false);}
  }

  return <ScrollView style={s.screen} contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
    <View style={s.logoCircle}><Text style={s.logo}>🐱</Text></View>
    <Text style={s.brand}>MiauConecta<Text style={s.brandDot}>.</Text></Text>
    <Text style={s.subtitle}>Um mundo de carinho e conexões.</Text>
    <View style={s.card}>
      <Text style={s.title}>{isRegister?'Crie sua conta':asAdmin?'Acesso administrativo':'Bem-vindo de volta!'}</Text>
      <Text style={s.description}>{isRegister?'Faça parte da nossa comunidade de tutores.':asAdmin?'Entre com uma conta de administrador.':'Entre para continuar conectado à comunidade.'}</Text>
      {isRegister&&<>
        <Text style={s.label}>Nome completo</Text>
        <TextInput style={s.input} placeholder="Seu nome" placeholderTextColor={C.secondary} value={name} onChangeText={setName} autoCapitalize="words"/>
        <Text style={s.label}>Nome de usuário</Text>
        <TextInput style={s.input} placeholder="Ex.: marinagato" placeholderTextColor={C.secondary} value={username} onChangeText={setUsername} autoCapitalize="none"/>
      </>}
      <Text style={s.label}>E-mail</Text>
      <TextInput style={s.input} placeholder="seuemail@exemplo.com" placeholderTextColor={C.secondary} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false}/>
      <Text style={s.label}>Senha</Text>
      <TextInput style={s.input} placeholder="Mínimo de 8 caracteres" placeholderTextColor={C.secondary} value={password} onChangeText={setPassword} secureTextEntry/>
      {!isRegister&&<Pressable style={s.forgot} onPress={()=>{setMessage('');router.push({pathname:'/recuperar-senha',params:{email:email.trim().toLowerCase()}});}}>
        <Text style={s.forgotText}>Esqueceu sua senha?</Text>
      </Pressable>}
      {isRegister&&<>
        <Text style={s.label}>Confirmar senha</Text>
        <TextInput style={s.input} placeholder="Digite a senha novamente" placeholderTextColor={C.secondary} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry/>
      </>}
      {!!message&&<View style={[s.messageBox,error&&s.errorBox]}><Text style={[s.messageText,error&&s.errorText]}>{message}</Text></View>}
      <Pressable style={[s.submitButton,loading&&s.disabled]} onPress={handleSubmit} disabled={loading}>
        {loading?<ActivityIndicator color="#FFFFFF"/>:<Text style={s.submitText}>{isRegister?'Criar minha conta':asAdmin?'Entrar como administrador':'Entrar'}</Text>}
      </Pressable>
      {!asAdmin&&<Pressable onPress={()=>{setIsRegister(!isRegister);setMessage('');}} style={s.switchButton}>
        <Text style={s.switchText}>{isRegister?'Já possui uma conta? ':'Ainda não tem uma conta? '}<Text style={s.switchHighlight}>{isRegister?'Fazer login':'Cadastre-se'}</Text></Text>
      </Pressable>}
      {!isRegister&&<Pressable onPress={()=>{setAsAdmin(!asAdmin);setMessage('');}} style={s.adminSwitch}>
        <Text style={s.switchText}>{asAdmin?'Não é administrador? ':'É administrador? '}<Text style={s.switchHighlight}>{asAdmin?'Voltar ao login':'Admin'}</Text></Text>
      </Pressable>}
    </View>
    <Text style={s.footer}>Feito com carinho para quem ama gatos. ♡</Text>
  </ScrollView>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:C.background},container:{flexGrow:1,justifyContent:'center',alignItems:'center',padding:24,paddingVertical:36},
 logoCircle:{width:76,height:76,borderRadius:38,backgroundColor:C.lightGreen,alignItems:'center',justifyContent:'center',marginBottom:14},logo:{fontSize:40},
 brand:{fontSize:29,fontWeight:'800',color:C.text,letterSpacing:-1},brandDot:{color:C.green},
 subtitle:{color:C.secondary,fontSize:12,marginTop:5,marginBottom:28,textAlign:'center'},
 card:{width:'100%',maxWidth:440,backgroundColor:C.white,borderRadius:22,padding:25,borderWidth:1,borderColor:C.border},
 title:{fontSize:23,fontWeight:'800',color:C.text,marginBottom:8},description:{color:C.secondary,fontSize:12,lineHeight:19,marginBottom:22},
 label:{color:C.text,fontSize:12,fontWeight:'700',marginBottom:7,marginTop:13},
 input:{minHeight:48,borderWidth:1,borderColor:C.border,borderRadius:12,paddingHorizontal:13,color:C.text,backgroundColor:'#FEFEFC',fontSize:13},
 forgot:{alignSelf:'flex-end',marginTop:12,paddingVertical:4,paddingLeft:12},forgotText:{color:C.green,fontSize:12,fontWeight:'700'},
 messageBox:{backgroundColor:C.lightGreen,padding:12,borderRadius:10,marginTop:18},errorBox:{backgroundColor:'#FCEAEA'},
 messageText:{color:C.green,fontSize:12,lineHeight:18},errorText:{color:C.error},
 submitButton:{minHeight:49,borderRadius:13,backgroundColor:C.green,alignItems:'center',justifyContent:'center',marginTop:22},
 disabled:{opacity:.6},submitText:{color:C.white,fontSize:14,fontWeight:'800'},switchButton:{marginTop:20,alignItems:'center'},
 switchText:{color:C.secondary,fontSize:12,textAlign:'center'},switchHighlight:{color:C.green,fontWeight:'800'},
 adminSwitch:{marginTop:12,alignItems:'center'},
 footer:{color:C.secondary,fontSize:11,marginTop:25,textAlign:'center'}
});
