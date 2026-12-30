use sfo_http::{
    http::StatusCode,
    http_server::{HttpMethod, HttpServer, Response},
    hyper_server::{HyperHttpServer, HyperResponse},
};

pub fn register(server: &mut HyperHttpServer) {
    server.serve("/api/health", HttpMethod::GET, |_| async {
        let mut response = HyperResponse::new(StatusCode::OK);
        response.set_content_type("application/json")?;
        response.set_body(br#"{"status":"ok"}"#.to_vec());
        Ok(response)
    });
}
