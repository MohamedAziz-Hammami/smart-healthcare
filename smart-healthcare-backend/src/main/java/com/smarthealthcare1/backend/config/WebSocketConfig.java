package com.smarthealthcare1.backend.config;

import com.smarthealthcare1.backend.model.ChatConversation;
import com.smarthealthcare1.backend.model.User;
import com.smarthealthcare1.backend.repository.ChatConversationRepository;
import com.smarthealthcare1.backend.repository.UserRepository;
import com.smarthealthcare1.backend.security.JwtUtil;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.security.Principal;
import java.util.Collections;
import java.util.Optional;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Autowired
    private JwtUtil jwtUtil;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ChatConversationRepository conversationRepository;

    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        config.enableSimpleBroker("/topic");
        config.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns(
                        "http://localhost",
                        "http://localhost:*",
                        "https://localhost",
                        "https://localhost:*",
                        "capacitor://localhost",
                        "ionic://localhost",
                        "https://*.onrender.com",
                        "https://*.run.app",
                        "https://*.up.railway.app",
                        "http://127.0.0.1",
                        "http://127.0.0.1:*",
                        "http://192.168.*",
                        "http://192.168.*:*",
                        "http://10.*",
                        "http://10.*:*",
                        "http://172.*",
                        "http://172.*:*"
                );
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor accessor =
                        MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (accessor == null) {
                    return message;
                }

                if (StompCommand.CONNECT.equals(accessor.getCommand())) {
                    String authHeader = accessor.getFirstNativeHeader("Authorization");
                    if (authHeader == null || !authHeader.startsWith("Bearer ")) {
                        throw new IllegalArgumentException("Jeton JWT manquant pour la connexion WebSocket.");
                    }
                    String token = authHeader.substring(7);
                    if (!jwtUtil.validateToken(token)) {
                        throw new IllegalArgumentException("Jeton JWT invalide.");
                    }
                    String email = jwtUtil.extractEmail(token);
                    String role = jwtUtil.extractRole(token);
                    String userId = jwtUtil.extractUserId(token);

                    Optional<User> userOpt = userRepository.findByEmail(email);
                    if (userOpt.isPresent()) {
                        String statut = userOpt.get().getStatut();
                        if ("BANNI".equals(statut) || "INACTIF".equals(statut)) {
                            throw new IllegalArgumentException("Compte suspendu ou banni.");
                        }
                        if (userId == null) {
                            userId = userOpt.get().getId();
                        }
                    }

                    UsernamePasswordAuthenticationToken auth =
                            new UsernamePasswordAuthenticationToken(
                                    userId != null ? userId : email,
                                    email,
                                    Collections.singletonList(new SimpleGrantedAuthority(role))
                            );
                    accessor.setUser(auth);
                } else if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
                    Principal user = accessor.getUser();
                    String destination = accessor.getDestination();
                    if (user == null || destination == null) {
                        throw new IllegalArgumentException("Abonnement non autorisé.");
                    }
                    String callerId = user.getName();
                    boolean isAdmin = (user instanceof UsernamePasswordAuthenticationToken tok) &&
                            tok.getAuthorities().stream().anyMatch(a -> "ADMIN".equals(a.getAuthority()));

                    if (destination.startsWith("/topic/chat.")) {
                        String convId = destination.substring("/topic/chat.".length());
                        ChatConversation conv = conversationRepository.findById(convId).orElse(null);
                        if (conv == null || (!isAdmin && !callerId.equals(conv.getPatientId()) && !callerId.equals(conv.getMedecinId()))) {
                            throw new IllegalArgumentException("Accès refusé à cette conversation.");
                        }
                    } else if (destination.startsWith("/topic/user.") && destination.endsWith(".inbox")) {
                        String targetId = destination.substring("/topic/user.".length(), destination.length() - ".inbox".length());
                        if (!isAdmin && !callerId.equals(targetId)) {
                            throw new IllegalArgumentException("Accès refusé au canal utilisateur.");
                        }
                    } else if (destination.startsWith("/topic/admin.") && !isAdmin) {
                        throw new IllegalArgumentException("Canal réservé à l'administration.");
                    }
                }
                return message;
            }
        });
    }
}
